<script setup lang="ts">
// The key for a button ("Enter", "R"), shown in it on devices with a mouse or trackpad (so, a keyboard) while
// shortcuts are on. Hidden from screen readers: the button's aria-keyshortcuts says it instead.
defineProps<{ k: string }>()
const on = useShortcutsOn()
</script>

<template>
  <kbd v-if="on" class="key-hint" aria-hidden="true">{{ k }}</kbd>
</template>

<style scoped lang="scss">
.key-hint {
  display: none;
  margin-inline-start: $space-1;
  padding: 0 0.35em;
  border: 1px solid currentcolor;
  border-radius: 4px;
  font-family: $font-body;
  font-size: 0.75em;
  font-weight: 600;
  line-height: 1.4;
  opacity: 0.8;

  @media (hover: hover) and (pointer: fine) {
    display: inline-block;
  }
}
</style>
