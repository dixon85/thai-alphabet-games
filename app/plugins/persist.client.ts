// Loads saved settings and progress once the first page has finished hydrating, so the server-rendered HTML and
// the first client render match (the server can't see browser storage). `app:mounted` is too early: pages are
// async components that hydrate after it. Also applies settings that affect the whole page.
export default defineNuxtPlugin((nuxtApp) => {
  const settings = useSettingsStore()
  const progress = useProgressStore()
  let done = false

  nuxtApp.hook('app:suspense:resolve', () => {
    if (done) return
    done = true
    settings.load()
    progress.load()
    initProgressFile()

    // Save anything still waiting when the tab is closed, reloaded or sent to the background.
    const flush = () => {
      settings.flush()
      progress.flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush()
    })

    // The theme was already applied before the first paint (the head script in nuxt.config); this keeps it
    // in step when it's changed in Settings.
    watch(() => settings.settings.theme, (theme) => {
      const root = document.documentElement
      if (theme === 'system') root.removeAttribute('data-theme')
      else root.setAttribute('data-theme', theme)
    }, { immediate: true })

    watch(() => settings.settings.motion, (motion) => {
      const root = document.documentElement
      if (motion === 'system') root.removeAttribute('data-motion')
      else root.setAttribute('data-motion', motion)
    }, { immediate: true })
  })
})
