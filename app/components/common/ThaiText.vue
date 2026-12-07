<script setup lang="ts">
// Wraps every Thai string so screen readers switch to Thai pronunciation and the Thai font applies.
withDefaults(defineProps<{ as?: string }>(), { as: 'span' })
</script>

<template>
  <component :is="as" lang="th" class="thai-text">
    <slot />
  </component>
</template>

<style scoped lang="scss">
.thai-text {
  font-family: $font-body;
}
</style>
