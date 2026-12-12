<script setup lang="ts">
import type { Attempt, PlacementResult } from '#shared/types/progress'
import { unitById } from '#content/curriculum'
import { PASS, placementQuestions, placementResult, placementUnits } from '~/utils/lessonPlan'
import { quickQuestion } from '~/utils/quickQuiz'

// The optional check at the start of the path: five questions a set (four for a vowel set), unit by unit, until
// one scores under 70%. While answering it fills the screen like a lesson, under the same game bar. "I don't know" is always there, so guessing doesn't place anyone too far ahead.
// It suggests where to start; the learner can still start from lesson 1.
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const { unitName } = usePathNames()

const phase = ref<'intro' | 'quiz' | 'result'>('intro')
const unitIndex = ref(0)
const questionIndex = ref(0)
const stage = ref<HTMLElement | null>(null)
const playing = usePlaying()
const passed = ref(new Map<string, boolean>())
const attempts = ref<Attempt[]>([])
const result = ref<PlacementResult | null>(null)

const unit = computed(() => placementUnits[unitIndex.value])
const questions = computed(() => (unit.value ? placementQuestions(unit.value).map(q => quickQuestion(q.itemId, q.format)) : []))

function unitDone(answers: Attempt[]) {
  attempts.value = [...attempts.value, ...answers]
  const score = answers.length ? answers.filter(a => a.correct).length / answers.length : 0
  passed.value.set(unit.value!.id, score >= PASS)
  if (score >= PASS && unitIndex.value + 1 < placementUnits.length) {
    unitIndex.value += 1
    questionIndex.value = 0
    return
  }
  const done = new Set(Object.keys(progress.data.lessons))
  result.value = placementResult(passed.value, done, Date.now())
  phase.value = 'result'
}

// The bar: "Check where to start · Set 1" (or "Check · Set 1" when narrow) and "3/5" within the set. The check
// stops at the first set you don't know, so there's no overall total to count towards.
const barTitle = computed(() => (unit.value ? t('check.bar', { unit: unitName(unit.value) }) : ''))
const barShort = computed(() => (unit.value ? t('check.barShort', { unit: unitName(unit.value) }) : ''))
const barProgress = computed(() => {
  const n = questionIndex.value + 1
  const total = questions.value.length
  return { short: `${n}/${total}`, long: t('check.progress', { n, total }) }
})

// Answering fills the screen (no site header or page heading); the intro and the result are ordinary pages.
watch(phase, (p) => {
  playing.value = p === 'quiz'
  void nextTick(() => {
    window.scrollTo({ top: 0 })
    stage.value?.focus({ preventScroll: true })
  })
})
onBeforeUnmount(() => (playing.value = false))
// Enter starts the check, and on the result takes the suggested start (the quiz has its own keys).
usePrimaryEnter(stage, () => phase.value !== 'quiz')

const leave = () => navigateTo(localePath('/lessons'))

const startUnit = computed(() => (result.value ? unitById.get(result.value.startUnitId)! : undefined))
const knownNames = computed(() => (result.value?.knownUnitIds ?? []).map(id => unitName(unitById.get(id)!)).join(', '))
const fromStart = computed(() => startUnit.value?.id === placementUnits[0]!.id)

// Either way the answers count: letters answered right start as known, but only just.
function accept() {
  progress.recordAttempts(attempts.value)
  progress.setPlacement(result.value)
  void navigateTo(localePath(`/lessons/${result.value!.startUnitId}`))
}
function fromLessonOne() {
  progress.recordAttempts(attempts.value)
  progress.setPlacement(null)
  void navigateTo(localePath('/lessons'))
}
</script>

<template>
  <section ref="stage" class="game__stage placement" tabindex="-1" :aria-label="t('check.heading')">
    <template v-if="phase === 'intro'">
      <h2>{{ t('check.introTitle') }}</h2>
      <p>{{ t('check.intro') }}</p>
      <p class="placement__actions">
        <button type="button" class="btn btn--primary" aria-keyshortcuts="Enter" @click="phase = 'quiz'">{{ t('check.start') }}<KeyHint k="Enter" /></button>
        <NuxtLink :to="localePath('/lessons')" class="btn">{{ t('check.cancel') }}</NuxtLink>
      </p>
    </template>

    <template v-else-if="phase === 'quiz' && unit">
      <GameBar :title="barTitle" :title-short="barShort" :progress="barProgress">
        <button type="button" class="icon-btn" :aria-label="t('check.leave')" :title="t('check.leave')" @click="leave">
          <CloseIcon />
        </button>
      </GameBar>
      <QuickQuiz :key="unit.id" v-model:index="questionIndex" :questions="questions" context="placement" :unit-id="unit.id" unsure :reveal="false" @complete="unitDone" />
    </template>

    <template v-else-if="phase === 'result' && result && startUnit">
      <h2>{{ fromStart ? t('check.resultStart') : t('check.resultAt', { unit: unitName(startUnit) }) }}</h2>
      <p v-if="knownNames">{{ t('check.known', { units: knownNames }) }}</p>
      <p v-if="startUnit.kind === 'concept'">{{ t('check.conceptFirst', { unit: unitName(startUnit) }) }}</p>
      <p class="placement__actions">
        <button type="button" class="btn btn--primary" aria-keyshortcuts="Enter" @click="accept">{{ fromStart ? t('check.startOne') : t('check.startAt', { unit: unitName(startUnit) }) }}<KeyHint k="Enter" /></button>
        <button v-if="!fromStart" type="button" class="btn" @click="fromLessonOne">{{ t('check.startOne') }}</button>
      </p>
    </template>
  </section>
</template>

<style scoped lang="scss">
// Not "check": that class is the site-wide checkbox label (a one-row flex), which squashed this whole box.
.placement {
  &:focus {
    outline: none;
  }

  h2,
  p {
    margin: 0;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
  }
}
</style>
