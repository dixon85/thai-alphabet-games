<script setup lang="ts">
import { lessonContextKey } from '~/utils/lessonContext'

// The box for a lesson step that isn't a game (warm-up, card, slides, find the key, lesson complete), with the
// same slim bar a game shows inside a lesson: where the learner is, and × to leave (saved, to resume).
const lesson = inject(lessonContextKey, null)
const stage = ref<HTMLElement | null>(null)
// A lesson keeps the page in "playing" mode (no site header or footer) between its games too.
const playing = usePlaying()
onMounted(() => {
  if (lesson) playing.value = true
  stage.value?.focus({ preventScroll: true })
})
</script>

<template>
  <section ref="stage" class="game__stage lesson-stage" tabindex="-1" :aria-label="lesson?.step.value">
    <GameBar v-if="lesson" :title="lesson.step.value" :progress="lesson.progress.value">
      <button type="button" class="icon-btn" :aria-label="lesson.leaveLabel.value" :title="lesson.leaveLabel.value" @click="lesson.leave()">
        <CloseIcon />
      </button>
    </GameBar>
    <slot />
  </section>
</template>

<style scoped lang="scss">
.lesson-stage:focus {
  outline: none;
}
</style>
