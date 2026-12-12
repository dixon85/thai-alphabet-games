<script setup lang="ts">
import type { Component } from 'vue'
import type { Unit } from '#shared/types/content'
import type { Attempt, GameId, UnitResult } from '#shared/types/progress'
import { gradeFor, itemResults, recommendationFor, setAccuracy } from '#shared/utils/grading'
import { lessonContextKey } from '~/utils/lessonContext'
import { carryOverItems, nextGradedUnit, practiceGames, type PracticeGame } from '~/utils/lessonPlan'
import { newId } from '~/utils/id'
import type { GameOutcome } from '~/composables/useGameSession'

// Each game's code loads when a step first needs it, so opening a lesson or set practice doesn't download them all (Stage 6.2).
const SoundQuiz = defineAsyncComponent(() => import('~/components/games/SoundQuiz.vue'))
const ListeningQuiz = defineAsyncComponent(() => import('~/components/games/ListeningQuiz.vue'))
const ClassSort = defineAsyncComponent(() => import('~/components/games/ClassSort.vue'))
const ToneCalculator = defineAsyncComponent(() => import('~/components/games/ToneCalculator.vue'))
const VowelMatch = defineAsyncComponent(() => import('~/components/games/VowelMatch.vue'))
const TypingDojo = defineAsyncComponent(() => import('~/components/games/TypingDojo.vue'))
const MemoryMatch = defineAsyncComponent(() => import('~/components/games/MemoryMatch.vue'))
const LetterRain = defineAsyncComponent(() => import('~/components/games/LetterRain.vue'))

// Set practice: every game once on the set's items, then the graded result. Left part-way, it resumes at the
// same game with the answers so far kept.
const props = defineProps<{ unit: Unit }>()
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const settings = useSettingsStore()
const audio = useAudio()
const playing = usePlaying()

const GAMES: Record<GameId, Component> = {
  'sound-quiz': SoundQuiz,
  'listening-quiz': ListeningQuiz,
  'class-sort': ClassSort,
  'tone-calculator': ToneCalculator,
  'vowel-match': VowelMatch,
  'typing-dojo': TypingDojo,
  'memory': MemoryMatch,
  'letter-rain': LetterRain,
}

const games = ref<PracticeGame[]>([])
const index = ref(0)
const attempts = ref<Attempt[]>([])
const carry = ref<string[]>([])

function plan() {
  carry.value = progress.data.carryOver[props.unit.id] ?? []
  const listening = settings.settings.listeningQuiz && !(audio.voicesLoaded.value && !audio.hasThaiVoice.value)
  games.value = practiceGames(props.unit, carry.value, listening)
  const open = progress.data.openPractice
  if (open?.unitId === props.unit.id) {
    index.value = Math.min(open.game, games.value.length - 1)
    attempts.value = open.attempts
  }
}
onMounted(() => {
  if (progress.loaded) plan()
  else watch(() => progress.loaded, ok => ok && plan(), { once: true })
})
onBeforeUnmount(() => (playing.value = false))

const current = computed(() => games.value[index.value])
watch(current, c => c && void nextTick(toStage), { once: true })
const { unitName } = usePathNames()
// The bar: "Set 1 · Set practice", and how far through ("3/7").
const stepLabel = computed(() => `${unitName(props.unit)} · ${t('lessons.setPractice')}`)
const stepProgress = computed(() => ({
  short: `${index.value + 1}/${games.value.length}`,
  long: t('practice.step', { n: index.value + 1, total: games.value.length }),
}))
function saveOpen() {
  progress.setOpenPractice({ unitId: props.unit.id, game: index.value, attempts: attempts.value, at: Date.now() })
}
function leave() {
  saveOpen()
  void navigateTo(localePath(`/lessons/${props.unit.id}`))
}
provide(lessonContextKey, {
  step: stepLabel,
  progress: stepProgress,
  leaveLabel: computed(() => t('practice.leave')),
  leave,
  // A finished game's results show this in place of Play again.
  continueLabel: computed(() => (index.value + 1 < games.value.length ? t('lesson.continue') : t('practice.seeResults'))),
  next: () => next(),
})

function onGame(outcome: GameOutcome) {
  const mine = outcome.attempts.map(a => ({ ...a, context: 'practice' as const, unitId: props.unit.id }))
  attempts.value = [...attempts.value, ...mine]
  progress.recordAttempts(mine)
  saveOpen()
}

const root = ref<HTMLElement | null>(null)
// Each game's box at the top of the screen, as when a game starts on its own page.
function toStage() {
  const stage = root.value?.querySelector<HTMLElement>('.game__stage')
  if (stage) window.scrollTo({ top: Math.max(0, stage.getBoundingClientRect().top + window.scrollY - 8) })
}

function next() {
  if (index.value + 1 < games.value.length) {
    index.value += 1
    saveOpen()
    void nextTick(toStage)
    return
  }
  finish()
}

// Grades: per-item accuracy over the graded games, the set grade the mean of those, and the recommendation.
function finish() {
  const items = itemResults(attempts.value)
  const accuracy = setAccuracy(items)
  const result: UnitResult = {
    id: newId(),
    unitId: props.unit.id,
    accuracy,
    grade: gradeFor(accuracy),
    items,
    recommendation: recommendationFor(accuracy),
    at: Date.now(),
  }
  const nextUnit = nextGradedUnit(props.unit.id)
  const carryOn = result.recommendation === 'nextWithReview' && nextUnit ? { unitId: nextUnit.id, items: carryOverItems(result) } : undefined
  progress.addResult(result, carryOn)
  void navigateTo(localePath(`/lessons/${props.unit.id}/results`))
}
</script>

<template>
  <div v-if="current" ref="root" class="practice">
    <component :is="GAMES[current.game]" :key="index" mode="practice" :unit-id="unit.id" v-bind="current.props" @complete="onGame" />
  </div>
</template>

<style scoped lang="scss">
.practice {
  display: grid;
  gap: $space-4;

}
</style>
