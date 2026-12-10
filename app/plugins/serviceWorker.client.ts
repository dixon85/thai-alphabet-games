// Registers the service worker (Stage 5.4) and applies an update at the next page change, so a page never mixes
// two builds (composables/useAppUpdate.ts). An update already waiting when the app starts (a reload, an address
// typed in, the installed app opened again) is applied straight away, before the learner does anything: the
// browser itself keeps the old version through a reload (Stage 5.4.2). Settings and progress are saved as the page goes (pagehide,
// plugins/persist.client.ts), so nothing is lost. An app left open is checked for an update when it comes back
// to the screen, at most once an hour.
//
// Not in development (Vite serves files that change all the time), and only where the browser has workers.
const CHECK_EVERY_MS = 60 * 60 * 1000

export default defineNuxtPlugin(() => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  const router = useRouter()
  let lastCheck = Date.now()

  navigator.serviceWorker.getRegistration()
    .then((r) => {
      if (!r?.waiting || !navigator.serviceWorker.controller) return
      setRegistration(r)
      // At most once a minute: if the new version can't take over, keep the old one rather than reload forever.
      const key = 'tag:v1:update-at-start'
      const last = Number(sessionStorage.getItem(key) ?? 0)
      if (Date.now() - last < 60_000) return
      sessionStorage.setItem(key, String(Date.now()))
      void applyUpdate(window.location.pathname + window.location.search + window.location.hash)
    })
    .catch(() => { /* storage blocked: the update applies at the next page change */ })

  // After the page has loaded, so caching the site doesn't slow the first visit.
  const register = () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then(setRegistration)
      .catch(() => { /* no offline copy this time: the site works as before */ })
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return
    lastCheck = Date.now()
    navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => { /* offline */ })
  })

  // If the new version can't take over in time, the page change goes ahead as usual, on the current version.
  let carryOn = false
  router.beforeEach((to, from) => {
    if (carryOn || !from.matched.length || !updateWaiting()) {
      carryOn = false
      return
    }
    void applyUpdate(to.fullPath).then((switched) => {
      if (switched) return
      carryOn = true
      void router.push(to.fullPath)
    })
    return false
  })
})
