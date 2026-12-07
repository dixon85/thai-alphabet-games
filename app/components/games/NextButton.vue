<script setup lang="ts">
// "Next" after an answer. Any key moves on too (Enter, Space, →, a number key…), so keyboard players
// never leave the answer keys. Keys only count after a short pause, so a quick double press can't skip
// past the correction, which is the moment the learning happens.
const props = withDefaults(defineProps<{ label?: string, guardMs?: number }>(), { label: undefined, guardMs: 600 })
const emit = defineEmits<{ next: [] }>()
const { t } = useI18n()
const button = ref<HTMLButtonElement | null>(null)

const IGNORED = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape', 'ContextMenu', 'OS', 'Fn'])
let readyAt = 0
let fired = false

function onKey(e: KeyboardEvent) {
  if (fired || IGNORED.has(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  if (/^F\d+$/.test(e.key)) return
  const target = e.target as HTMLElement | null
  if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return
  // Enter or Space on a focused button is that button's own click.
  if (target?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return
  e.preventDefault()
  if (performance.now() < readyAt) return
  go()
}

function go() {
  if (fired) return
  fired = true
  emit('next')
}

onMounted(() => {
  readyAt = performance.now() + props.guardMs
  window.addEventListener('keydown', onKey)
  // Focus moves here after an answer, so screen-reader and keyboard users land on it.
  button.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <span class="next">
    <button ref="button" type="button" class="btn btn--primary" @click="go">{{ label ?? t('gameUi.next') }}</button>
    <span class="next__hint">{{ t('gameUi.anyKey') }}</span>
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
