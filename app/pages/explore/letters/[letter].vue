<script setup lang="ts">
import { letterById } from '#content/letters'
import { idOfSlug } from '~/utils/slugs'

definePageMeta({
  breadcrumbsWideOnly: true,
  breadcrumbs: [
    { labelKey: 'nav.letters', to: '/explore/letters' },
    { label: (route) => {
      const l = letterById.get(idOfSlug(String(route.params.letter)))
      return l ? `${l.char} ${l.nameRoman}` : ''
    } },
  ],
  validate: route => letterById.has(idOfSlug(String(route.params.letter))),
})

const route = useRoute()
const { t } = useI18n()

const letter = computed(() => letterById.get(idOfSlug(String(route.params.letter)))!)
const params = computed(() => ({
  char: letter.value.char,
  name: letter.value.nameRoman,
  meaning: t(`content.letter.${letter.value.id}.meaning`),
  word: letter.value.pictureWord,
  class: t(`content.class.${letter.value.class}`).toLowerCase(),
}))

usePageSeo({ titleKey: 'explore.letters.letterTitle', descriptionKey: 'explore.letters.letterDescription', params })
useLearningResourceLd(() => t('explore.letters.letterTitle', params.value), () => t('explore.letters.letterDescription', params.value))
</script>

<template>
  <LetterExplorer :selected-id="letter.id" />
</template>
