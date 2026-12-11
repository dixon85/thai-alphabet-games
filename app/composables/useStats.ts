/**
 * Sending usage statistics (Stage 5.5; plugins/stats.client.ts loads Umami). `track` sends a custom event only
 * when statistics are configured, loaded and switched on: Settings → Usage statistics turns them off at once.
 * Event data is kept to one or two short values, each a range or an id from the curriculum, never anything
 * the learner typed or answered: each value also counts towards the free plan's monthly allowance.
 */
type Umami = { track: (name: string, data?: Record<string, string | number>) => void }

export function useStats() {
  const config = useRuntimeConfig()
  const settings = useSettingsStore()
  /** Statistics are part of this build at all (a website id is set). */
  const available = computed(() => !!config.public.umamiWebsiteId)

  function track(name: string, data?: Record<string, string | number>) {
    if (!import.meta.client || !available.value || !settings.settings.usageStats) return
    ;(window as { umami?: Umami }).umami?.track(name, data)
  }

  return { available, track }
}
