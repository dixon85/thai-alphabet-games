<script setup lang="ts">
import { owner } from '#content/owner'

definePageMeta({ breadcrumbs: [{ labelKey: 'nav.about' }] })
usePageSeo({ titleKey: 'about.title', descriptionKey: 'about.description' })
const { t } = useI18n()
</script>

<template>
  <InfoPage section="about" contact>
    <p v-if="owner.koFi">{{ t('support.body') }} <SupportLink /></p>
  </InfoPage>
</template>
