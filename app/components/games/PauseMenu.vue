<script setup lang="ts">
import type { PauseReason } from '~/composables/useGamePause'

// The pause screen of the timed games: over the board (which is hidden, so a paused round can't be studied),
// under the game bar. Resume has focus, so Enter or Space resumes; Esc does too.
defineProps<{
  reason: PauseReason | null
  /** Quit back to the ready card (freestyle); in a lesson the bar's × leaves instead. */
  canQuit?: boolean
}>()
const emit = defineEmits<{ resume: [], restart: [], quit: [] }>()
const { t } = useI18n()
const resumeBtn = ref<HTMLButtonElement | null>(null)
onMounted(() => resumeBtn.value?.focus({ preventScroll: true }))
</script>

<template>
  <div class="pause" role="dialog" aria-modal="false" :aria-label="t('gameUi.paused')">
    <p class="pause__title">{{ t('gameUi.paused') }}</p>
    <p v-if="reason === 'idle' || reason === 'hidden'" class="pause__why">{{ t(`gameUi.pausedWhy.${reason}`) }}</p>
    <p class="pause__menu">
      <button ref="resumeBtn" type="button" class="btn btn--primary" @click="emit('resume')">{{ t('gameUi.resume') }}</button>
      <button type="button" class="btn" @click="emit('restart')">{{ t('gameUi.restart') }}</button>
      <button v-if="canQuit" type="button" class="btn" @click="emit('quit')">{{ t('gameUi.quit') }}</button>
    </p>
    <KeysOnly as="p" :shortcut="false" class="pause__hint">{{ t('gameUi.escToResume') }}</KeysOnly>
  </div>
</template>

<style scoped lang="scss">
.pause {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: $space-3;
  padding: $space-4;
  text-align: center;

  p {
    margin: 0;
  }

  &__title {
    font-family: $font-display;
    font-size: $text-xl;
    font-weight: 800;
  }

  &__why,
  &__hint {
    color: var(--muted);
  }

  &__hint {
    font-size: $text-sm;
  }

  &__menu {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-2;
  }
}
</style>
