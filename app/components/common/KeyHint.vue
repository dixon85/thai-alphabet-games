<script setup lang="ts">
// The key for a button ("Enter", "R"), shown in it where a keyboard is likely and shortcuts are on (KeysOnly).
// Hidden from screen readers: the button's aria-keyshortcuts says it instead.
defineProps<{ k: string }>()
</script>

<template>
  <KeysOnly as="kbd" class="key-hint" aria-hidden="true">{{ k }}</KeysOnly>
</template>

<style scoped lang="scss">
.key-hint {
  display: inline-block;
  margin-inline-start: $space-1;
  padding: 0 0.35em;
  border: 1px solid currentcolor;
  border-radius: 4px;
  font-family: $font-body;
  font-size: 0.75em;
  font-weight: 600;
  line-height: 1.4;
  opacity: 0.8;
}
</style>
