<script setup lang="ts">
import { owner } from '#content/owner'

// "Support this app": a plain link to the Ko-fi page (Stage 5.5), with no Ko-fi script on our pages. In the
// footer, on About and in Settings; worded for adults and never inside games, lessons or results. Shown only
// once content/owner.ts has a Ko-fi address.
withDefaults(defineProps<{ variant?: 'link' | 'button' }>(), { variant: 'link' })
const { t } = useI18n()
</script>

<template>
  <a v-if="owner.koFi" :href="owner.koFi" :class="variant === 'button' ? 'btn' : undefined" rel="noopener">{{ t('support.link') }}</a>
</template>
