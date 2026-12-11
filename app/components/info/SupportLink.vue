<script setup lang="ts">
import { owner } from '#content/owner'

// "Support this app": a plain link to the Ko-fi page (Stage 5.5), with no Ko-fi script on our pages. In the
// footer, on About and in Settings; worded for adults and never inside games, lessons or results. Shown only
// once content/owner.ts has a Ko-fi address. 'button': an outlined secondary button with a heart (the footer and
// Settings), never the solid primary colour of the learning buttons.
withDefaults(defineProps<{ variant?: 'link' | 'button' }>(), { variant: 'link' })
const { t } = useI18n()
</script>

<template>
  <a v-if="owner.koFi && variant === 'button'" :href="owner.koFi" class="btn btn--small" rel="noopener">
    <span aria-hidden="true">♥</span> {{ t('support.button') }}
  </a>
  <a v-else-if="owner.koFi" :href="owner.koFi" rel="noopener">{{ t('support.link') }}</a>
</template>

