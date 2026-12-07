/** LearningResource structured data for explorer and game pages. */
export function useLearningResourceLd(name: MaybeRefOrGetter<string>, description: MaybeRefOrGetter<string>) {
  const route = useRoute()
  const config = useRuntimeConfig()
  useHead(() => ({
    script: [
      {
        key: 'learning-resource-ld',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'LearningResource',
          'name': toValue(name),
          'description': toValue(description),
          'url': new URL(route.path, config.public.siteUrl).toString(),
          'inLanguage': 'en',
          'educationalLevel': 'Beginner',
          'teaches': 'Thai script',
          'isAccessibleForFree': true,
        }),
      },
    ],
  }))
}
