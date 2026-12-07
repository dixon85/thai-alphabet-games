<script setup lang="ts" generic="T extends string">
// A row of toggle chips for picking one option (filters, game options).
defineProps<{
  /** Accessible name for the group. */
  label: string
  options: readonly { value: T, label: string }[]
}>()

const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="chips" role="group" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="chip"
      :aria-pressed="model === o.value"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}

.chip {
  min-height: 44px;
  padding: $space-1 $space-4;
  border: 2px solid var(--line);
  border-radius: $radius-pill;
  background: var(--surface);
  font-weight: 600;
  cursor: pointer;

  &:hover {
    border-color: var(--ink);
  }

  &[aria-pressed='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--surface);
  }
}
</style>
