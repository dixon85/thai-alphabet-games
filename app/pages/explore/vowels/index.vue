<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.vowels' }] })

const { t } = useI18n()
usePageSeo({ titleKey: 'explore.vowels.title', descriptionKey: 'explore.vowels.description' })
useLearningResourceLd(() => t('explore.vowels.heading'), () => t('explore.vowels.description'))
</script>

<template>
  <div class="page">
    <h1>{{ t('explore.vowels.heading') }}</h1>
    <p class="lede">{{ t('explore.vowels.lede') }}</p>
    <VowelExplorer />
  </div>
</template>
