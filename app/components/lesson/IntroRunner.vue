<script setup lang="ts">
import type { LessonRef } from '#shared/types/content'
import { unitById } from '#content/curriculum'
import IntroLesson from '~/components/lesson/IntroLesson.vue'
import { lessonContextKey } from '~/utils/lessonContext'

// The introduction's own runner (Stage 6.4.2): its six screens, then Lesson complete, in the same bar as any
// lesson. LessonRunner carries every other step (warm-up, cards and their tips, slides, games, Find the key),
// none of which the introduction has; run by it, the introduction's page loaded all their code and went over
// its 180 KB budget. What the two share is small: the bar, leaving (×) and recording the lesson as done.
const props = defineProps<{ lesson: LessonRef }>()
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const playing = usePlaying()
const unit = unitById.get(props.lesson.unitId)!

const done = ref(false)
const startedAt = Date.now()
const { unitName, lessonShort } = usePathNames()
const stepLabel = computed(() => `${unitName(unit)} · ${lessonShort(props.lesson)}`)
const stepProgress = computed(() => {
  const n = done.value ? 2 : 1
  return { short: `${n}/2`, long: t('lesson.step', { n, total: 2 }) }
})

onMounted(() => {
  const mark = () => progress.setOpenLesson({ lessonId: props.lesson.id, step: 0, at: startedAt })
  if (progress.loaded) mark()
  else watch(() => progress.loaded, ok => ok && mark(), { once: true })
})
onBeforeUnmount(() => (playing.value = false))

/** × in the bar: part-way, it keeps the place (the path's Continue comes back here); once done, it clears it. */
function leave() {
  if (done.value) {
    if (progress.data.openLesson?.lessonId === props.lesson.id) progress.setOpenLesson(null)
  }
  else progress.setOpenLesson({ lessonId: props.lesson.id, step: 0, at: startedAt })
  void navigateTo(localePath(`/lessons/${unit.id}`))
}
provide(lessonContextKey, {
  step: stepLabel,
  progress: stepProgress,
  leaveLabel: computed(() => t('lesson.leave')),
  leave,
  continueLabel: computed(() => t('lesson.continue')),
  next: () => finish(),
})

/** Nothing is scored: the lesson is recorded as done, at 100%, as a lesson with nothing to answer is. */
function finish() {
  if (done.value) return
  progress.completeLesson(props.lesson.id, 1, 1)
  done.value = true
  void nextTick(() => window.scrollTo({ top: 0 }))
}
</script>

<template>
  <div class="lesson">
    <LessonStage v-if="!done" key="intro">
      <IntroLesson @done="finish" />
    </LessonStage>
    <LessonStage v-else key="done">
      <LazyLessonComplete :lesson="lesson" :accuracy="1" :new-item-accuracy="1" :scored="false" />
    </LessonStage>
  </div>
</template>
