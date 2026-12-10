// Registers the service worker (Stage 5.4) and applies an update at the next page change, so a page never mixes
// two builds (composables/useAppUpdate.ts). Settings and progress are saved as the page goes (pagehide,
// plugins/persist.client.ts), so nothing is lost. An app left open is checked for an update when it comes back
// to the screen, at most once an hour.
//
// Not in development (Vite serves files that change all the time), and only where the browser has workers.
const CHECK_EVERY_MS = 60 * 60 * 1000

export default defineNuxtPlugin(() => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  const router = useRouter()
  let lastCheck = Date.now()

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

  router.beforeEach((to, from) => {
    if (!from.matched.length || !updateWaiting()) return
    applyUpdate(to.fullPath)
    return false
  })
})
