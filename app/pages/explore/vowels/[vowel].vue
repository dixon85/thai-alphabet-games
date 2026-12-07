<script setup lang="ts">
import { vowelById } from '#content/vowels'
import { idOfSlug } from '~/utils/slugs'

definePageMeta({
  breadcrumbsWideOnly: true,
  breadcrumbs: [
    { labelKey: 'nav.vowels', to: '/explore/vowels' },
    { label: (route) => {
      const v = vowelById.get(idOfSlug(String(route.params.vowel)))
      return v ? `${v.form} ${v.roman}` : ''
    } },
  ],
  validate: route => vowelById.has(idOfSlug(String(route.params.vowel))),
})

const route = useRoute()
const { t } = useI18n()

const vowel = computed(() => vowelById.get(idOfSlug(String(route.params.vowel)))!)
const params = computed(() => ({
  form: vowel.value.form,
  roman: vowel.value.roman,
  length: t(`content.length.${vowel.value.length}`).toLowerCase(),
}))

usePageSeo({ titleKey: 'explore.vowels.vowelTitle', descriptionKey: 'explore.vowels.vowelDescription', params })
useLearningResourceLd(() => t('explore.vowels.vowelTitle', params.value), () => t('explore.vowels.vowelDescription', params.value))
</script>

<template>
  <VowelExplorer :selected-id="vowel.id" />
</template>
