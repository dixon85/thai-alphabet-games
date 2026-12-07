export interface PageSeoOptions {
  /** i18n key for the page title (50–60 characters). */
  titleKey: string
  /** i18n key for the meta description (120–155 characters). */
  descriptionKey: string
  /** Keep the page out of search results (lessons, settings, dev pages). Every page is kept out on a build
   * that isn't on a real domain (runtimeConfig.public.indexable). */
  noindex?: boolean
  /** Values for placeholders in the title and description. */
  params?: MaybeRefOrGetter<Record<string, string | number>>
}

/** Title, description, canonical URL, Open Graph and robots for a page, all translated. */
export function usePageSeo({ titleKey, descriptionKey, noindex = false, params = {} }: PageSeoOptions) {
  const { t } = useI18n()
  const route = useRoute()
  const config = useRuntimeConfig()

  const title = computed(() => t(titleKey, toValue(params)))
  const description = computed(() => t(descriptionKey, toValue(params)))
  const canonical = computed(() => new URL(route.path, config.public.siteUrl).toString())

  useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogType: 'website',
    ogUrl: canonical,
    ogSiteName: t('site.name'),
    twitterCard: 'summary',
    robots: noindex || !config.public.indexable ? 'noindex, nofollow' : 'index, follow',
  })

  useHead({
    link: [{ rel: 'canonical', href: canonical }],
  })
}
