import { countLessonsDone } from '#content/curriculum'
import { visitTimes } from '~/composables/useProgressFile'
import { returnVisit } from '~/utils/stats'

// Usage statistics (Stage 5.5): Umami Cloud's script, added in the browser only when a website id is set
// (NUXT_PUBLIC_UMAMI_WEBSITE_ID) and Settings → Usage statistics is on, so a learner who turned them off never
// loads it. The script counts page views itself, without cookies, honouring Do Not Track, and leaving out the
// address's query and #part. Every report passes `thaiAlphabetStatsGate` first, which drops it while statistics
// are off, so switching them off takes effect at once, without a reload. Lesson events come from the progress
// store's actions (useStats.track).
const GATE = 'thaiAlphabetStatsGate'

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const websiteId = String(config.public.umamiWebsiteId ?? '')
  if (import.meta.dev || !websiteId) return
  const settings = useSettingsStore()
  const progress = useProgressStore()
  const { track } = useStats()

  ;(window as unknown as Record<string, unknown>)[GATE] = (_type: string, payload: unknown) => (settings.settings.usageStats ? payload : false)

  let loaded = false
  function load() {
    if (loaded) return
    loaded = true
    const script = document.createElement('script')
    script.defer = true
    script.src = String(config.public.umamiScriptUrl)
    script.dataset.websiteId = websiteId
    script.dataset.doNotTrack = 'true'
    script.dataset.excludeSearch = 'true'
    script.dataset.excludeHash = 'true'
    script.dataset.beforeSend = GATE
    script.addEventListener('load', reportReturn, { once: true })
    document.head.append(script)
  }
  watch(() => settings.settings.usageStats, on => on && load(), { immediate: true })

  // Coming back after a day or more, as ranges (utils/stats.ts). Once a day at most: the previous visit is
  // then today. Visits are recorded by useProgressFile, which runs before this.
  function reportReturn() {
    const { previousVisitAt, lastVisitAt } = visitTimes()
    const firsts = Object.values(progress.data.lessons).map(l => l.firstAt)
    const visit = returnVisit(previousVisitAt, lastVisitAt ?? Date.now(), firsts.length ? Math.min(...firsts) : null)
    if (visit) track('return-visit', visit)
  }

  progress.$onAction(({ name, args, after }) => {
    after(() => {
      if (name === 'completeLesson') {
        track('lesson-complete', { lesson: String(args[0]), lessons: countLessonsDone(progress.data.lessons) })
      }
      else if (name === 'addResult') {
        const result = args[0] as { unitId: string, grade: string }
        track('set-practice', { set: result.unitId, grade: result.grade })
      }
      else if (name === 'setPlacement' && args[0]) {
        track('placement-check', { start: (args[0] as { startUnitId: string }).startUnitId })
      }
    })
  })
  window.addEventListener('appinstalled', () => track('installed'))
})
