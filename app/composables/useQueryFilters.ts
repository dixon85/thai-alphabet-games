import type { LocationQueryRaw } from 'vue-router'

/**
 * Explorer filters kept in the address (?class=mid, ?length=long&position=above), so they survive clicks,
 * reloads, previous/next, arrow keys and swipes, and can be shared.
 *
 * Pages are prerendered without a query, so the filters read as their defaults until the page has hydrated,
 * then switch to what the address says. That keeps the server and browser HTML identical.
 */
export function useQueryFilters<K extends string>(spec: Record<K, { default: string, allowed: readonly string[] }>) {
  const route = useRoute()
  const router = useRouter()
  const hydrated = ref(false)
  onMounted(() => (hydrated.value = true))

  const keys = Object.keys(spec) as K[]

  function current(key: K): string {
    const { default: fallback, allowed } = spec[key]
    if (!hydrated.value) return fallback
    const value = route.query[key]
    return typeof value === 'string' && allowed.includes(value) ? value : fallback
  }

  const values = reactive(Object.fromEntries(keys.map(key => [key, computed({
    get: () => current(key),
    set: (value: string) => {
      const query: LocationQueryRaw = { ...route.query, [key]: value === spec[key].default ? undefined : value }
      void router.replace({ query })
    },
  })]))) as unknown as Record<K, string>

  /** Only the filters that differ from their defaults, for links that keep them. */
  const query = computed(() => {
    const q: Record<string, string> = {}
    for (const key of keys) {
      const value = current(key)
      if (value !== spec[key].default) q[key] = value
    }
    return q
  })
  const queryString = computed(() => {
    const s = new URLSearchParams(query.value).toString()
    return s ? `?${s}` : ''
  })
  const active = computed(() => Object.keys(query.value).length > 0)

  return { values, query, queryString, active }
}
