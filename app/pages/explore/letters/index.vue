<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.letters' }] })

const { t } = useI18n()
usePageSeo({ titleKey: 'explore.letters.title', descriptionKey: 'explore.letters.description' })
useLearningResourceLd(() => t('explore.letters.heading'), () => t('explore.letters.description'))
</script>

<template>
  <div class="page">
    <h1>{{ t('explore.letters.heading') }}</h1>
    <p class="lede">{{ t('explore.letters.lede') }}</p>
    <LetterExplorer />
  </div>
</template>
