<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.privacy' }] })
usePageSeo({ titleKey: 'privacy.title', descriptionKey: 'privacy.description' })
const { t, tm, rt } = useI18n()
// Problem reports exist on trial builds only (Stage 6.5), so only they describe them.
const feedbackOn = useFeedbackOn()
const reportParagraphs = computed(() => (tm('privacy.reports.body') as Parameters<typeof rt>[0][]).map(p => rt(p)))
</script>

<template>
  <InfoPage section="privacy" contact>
    <section v-if="feedbackOn" aria-labelledby="problem-reports">
      <h2 id="problem-reports">{{ t('privacy.reports.heading') }}</h2>
      <p v-for="(text, i) in reportParagraphs" :key="i">{{ text }}</p>
    </section>
  </InfoPage>
</template>
