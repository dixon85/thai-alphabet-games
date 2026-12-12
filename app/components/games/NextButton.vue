<script setup lang="ts">
// "Next" after an answer. Any key moves on too (Enter, Space, →, a number key…), so keyboard players
// never leave the answer keys; R still replays the sound and ? shows the shortcuts. Keys only count after a
// short pause, so a quick double press can't skip past the correction, which is the moment the learning happens.
const props = withDefaults(defineProps<{ label?: string, guardMs?: number }>(), { label: undefined, guardMs: 600 })
const emit = defineEmits<{ next: [] }>()
const { t } = useI18n()
const shortcutsOn = useShortcutsOn()
const button = ref<HTMLButtonElement | null>(null)

let readyAt = 0
let fired = false

// Too soon after the answer, the key is swallowed (not passed on to anything else).
const onKey = () => {
  if (performance.now() >= readyAt) go()
}
useShortcuts({ enter: onKey, any: onKey })

function go() {
  if (fired) return
  fired = true
  emit('next')
}

onMounted(() => {
  readyAt = performance.now() + props.guardMs
  // Focus moves here after an answer, so screen-reader and keyboard users land on it.
  button.value?.focus({ preventScroll: true })
})
</script>

<template>
  <span class="next">
    <button ref="button" type="button" class="btn btn--primary" aria-keyshortcuts="Enter" @click="go">{{ label ?? t('gameUi.next') }}</button>
    <span v-if="shortcutsOn" class="next__hint">{{ t('gameUi.anyKey') }}</span>
  </span>
</template>

<style scoped lang="scss">
.next {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: $space-1;

  &__hint {
    color: var(--muted);
    font-size: $text-sm;

    // Only useful with a physical keyboard.
    @media (pointer: coarse) {
      display: none;
    }
  }
}
</style>
