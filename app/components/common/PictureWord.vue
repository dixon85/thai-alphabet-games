<script setup lang="ts">
// The picture for a word. An emoji placeholder for now; AI-generated images replace it later
// in the same 1:1 slot, so callers don't change.
withDefaults(defineProps<{
  image: string
  /** What the picture shows, read by screen readers. */
  alt: string
  /** 'fluid' takes its size from the --picture-size custom property set by the parent. */
  size?: 'sm' | 'md' | 'lg' | 'fluid'
}>(), { size: 'md' })
</script>

<template>
  <span class="picture-word" :class="`picture-word--${size}`" role="img" :aria-label="alt">
    <span aria-hidden="true">{{ image }}</span>
  </span>
</template>

<style scoped lang="scss">
.picture-word {
  display: inline-grid;
  place-items: center;
  aspect-ratio: 1;
  border-radius: $radius-card;
  background: var(--bg);
  line-height: 1;

  &--sm { width: 64px; font-size: 2.25rem; }
  &--md { width: 112px; font-size: 4rem; }
  &--lg { width: 160px; font-size: 6rem; }
  &--fluid { width: var(--picture-size, 160px); font-size: calc(var(--picture-size, 160px) * 0.6); }
}
</style>
