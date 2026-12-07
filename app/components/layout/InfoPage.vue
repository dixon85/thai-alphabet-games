<script setup lang="ts">
// Shared layout for the About, Privacy, Terms and Accessibility pages. Text comes from i18n `<section>.*`.
const props = defineProps<{
  section: 'about' | 'privacy' | 'terms' | 'accessibility'
}>()

const { t, te, tm, rt } = useI18n()

const paragraphs = computed(() => (tm(`${props.section}.body`) as unknown[]).map(p => rt(p as Parameters<typeof rt>[0])))
const draftKey = computed(() => `${props.section}.draft`)
const contactKey = computed(() => `${props.section}.contact`)
</script>

<template>
  <article class="page">
    <h1>{{ t(`${section}.heading`) }}</h1>
    <p v-if="te(draftKey)" class="notice">{{ t(draftKey) }}</p>
    <p v-for="(text, i) in paragraphs" :key="i">{{ text }}</p>
    <p v-if="te(contactKey)">{{ t(contactKey) }}</p>
  </article>
</template>
