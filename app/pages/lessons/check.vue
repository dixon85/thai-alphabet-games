<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.lessons', to: '/lessons' }, { labelKey: 'check.crumb' }] })
usePageSeo({ titleKey: 'check.title', descriptionKey: 'check.description', noindex: true })
const { t } = useI18n()
// While answering, the check fills the screen like a lesson: the heading stays for screen readers only.
const playing = usePlaying()
</script>

<template>
  <div class="page">
    <h1 :class="{ 'visually-hidden': playing }">{{ t('check.heading') }}</h1>
    <PlacementCheck />
  </div>
</template>

