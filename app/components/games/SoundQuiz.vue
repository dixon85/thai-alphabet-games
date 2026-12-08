<script setup lang="ts">
import { letters, letterById } from '#content/letters'
import { letterQuestions, type Question } from '~/utils/questions'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { QuizOption } from '~/components/common/QuizOptions.vue'
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'

// See a letter and pick its name, or see a name and pick the letter.
const props = withDefaults(defineProps<GameProps & {
  /** Lessons: `mixed` alternates letter → name and picture → letter, so a repeated letter isn't asked the same way twice running. */
  direction?: 'letterToName' | 'nameToLetter' | 'mixed'
}>(), { mode: 'freestyle', count: 10, unitId: null, direction: 'letterToName' })

const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const showRoman = useRomanisation()
const session = useGameSession('sound-quiz', props)

// Freestyle plays at a difficulty level (remembered between visits); lessons pass their own settings.
const freestyle = props.mode === 'freestyle'
const level = useGameOption<Level>('sound-quiz', 'level', 'medium', { remember: () => freestyle, allowed: LEVELS })
interface Config { direction: 'letterToName' | 'nameToLetter' | 'mixed', choices: number, lookAlike: boolean, letters: 'common' | 'current' | 'all', picture: boolean }
const LEVEL_CONFIG: Record<Level, Config> = {
  easy: { direction: 'letterToName', choices: 3, lookAlike: false, letters: 'common', picture: true },
  medium: { direction: 'letterToName', choices: 4, lookAlike: true, letters: 'current', picture: true },
  hard: { direction: 'nameToLetter', choices: 4, lookAlike: true, letters: 'current', picture: true },
  expert: { direction: 'nameToLetter', choices: 6, lookAlike: true, letters: 'all', picture: false },
}
const config = computed<Config>(() => (freestyle
  ? LEVEL_CONFIG[level.value]
  : { direction: props.direction, choices: 4, lookAlike: !!props.lookAlike, letters: 'current', picture: true }))
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const summary = computed(() => t(`difficulty.${level.value}`))

// Common: neither rare nor obsolete. Current: not obsolete. All: every one of the 44.
const pool = computed(() => props.pool ?? letters.filter((l) => {
  if (config.value.letters === 'all') return true
  if (config.value.letters === 'common') return !l.obsolete && !l.rare
  return !l.obsolete
}).map(l => l.id))

const questions = ref<Question[]>([])
const index = ref(0)
const chosen = ref<string | null>(null)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
let advanceTimer: ReturnType<typeof setTimeout> | undefined
const stop = () => clearTimeout(advanceTimer)
const roundStatus = computed(() => (finished.value || !questions.value.length ? undefined : t('gameUi.progress', { n: Math.min(index.value + 1, questions.value.length), total: questions.value.length })))

function start() {
  clearTimeout(advanceTimer)
  session.reset()
  questions.value = letterQuestions({
    pool: pool.value,
    focus: props.focus,
    weak: props.weak,
    count: props.count,
    lookAlike: config.value.lookAlike,
    includeObsolete: config.value.letters === 'all',
    options: config.value.choices,
  })
  index.value = 0
  chosen.value = null
  finished.value = null
}

// Freestyle waits for Start; lessons begin straight away.
onMounted(() => {
  if (props.mode !== 'freestyle') start()
})

const question = computed(() => questions.value[index.value])
const asked = computed(() => (config.value.direction === 'mixed' ? (index.value % 2 ? 'nameToLetter' : 'letterToName') : config.value.direction))
const target = computed(() => (question.value ? letterById.get(question.value.targetId) : undefined))
const meaning = (id: string) => t(`content.letter.${id}.meaning`)

const options = computed<QuizOption[]>(() => {
  const q = question.value
  if (!q) return []
  return q.optionIds.map((id) => {
    const l = letterById.get(id)!
    if (asked.value === 'nameToLetter') return { id, thai: l.char }
    return showRoman.value
      ? { id, label: l.nameRoman, sub: `${l.image} ${meaning(id)}` }
      : { id, label: `${l.image} ${meaning(id)}` }
  })
})

const isCorrect = computed(() => chosen.value !== null && chosen.value === question.value?.targetId)

function choose(id: string) {
  if (!question.value || chosen.value) return
  chosen.value = id
  session.record(question.value.targetId, id === question.value.targetId)
  if (id === question.value.targetId) advanceTimer = setTimeout(next, 1200)
}

function next() {
  clearTimeout(advanceTimer)
  if (!chosen.value) return
  if (index.value + 1 >= questions.value.length) {
    finished.value = session.finish(session.correct.value, { level: freestyle ? level.value : undefined })
    emit('complete', finished.value.outcome)
    return
  }
  index.value += 1
  chosen.value = null
}

onBeforeUnmount(() => clearTimeout(advanceTimer))

const barStats = computed(() => [{ text: `✓ ${session.correct.value}`, label: t('gameUi.rightSoFar', { n: session.correct.value }) }])
</script>

<template>
  <div class="game">
    <GameFrame v-model:phase="phase" game-key="soundQuiz" :summary="summary" :status="roundStatus" :stats="barStats" @start="start" @quit="stop">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="level" game-key="soundQuiz" />
      </template>

      <GameResult
        v-if="finished"
        :attempts="finished.outcome.attempts"
        :headline="t('gameUi.correctOf', { correct: finished.outcome.correct, total: finished.outcome.total })"
        :is-best="finished.isBest"
        :level-label="freestyle ? t(`difficulty.${level}`) : undefined"
        :best-text="finished.best !== undefined ? t('gameUi.bestAt', { best: finished.best, level: t(`difficulty.${level}`) }) : undefined"
        :hide-again="mode !== 'freestyle'"
        @again="start"
      />
      <template v-else-if="question && target">
        <ProgressBar hide-label :current="index + 1" :total="questions.length" />
        <template v-if="asked === 'letterToName'">
          <ThaiText as="p" class="game__prompt">{{ target.char }}</ThaiText>
        </template>
        <template v-else>
          <PictureWord v-if="config.picture" :image="target.image" :alt="meaning(target.id)" size="md" />
          <p class="game__prompt game__prompt--text">
            <template v-if="showRoman">{{ target.nameRoman }} · </template>{{ meaning(target.id) }}
          </p>
        </template>

        <!-- The question, then the feedback in the same place once answered, so nothing below moves. -->
        <div class="game__say">
          <p v-if="!chosen" class="game__question">{{ asked === 'letterToName' ? t('soundQuiz.whatName') : t('soundQuiz.whichLetter') }}</p>
          <!-- One line: "✗ ฬ lɔɔ jù-laa · kite 🔊". Screen readers also hear "Not quite. The answer was". -->
          <FeedbackLine compact :state="chosen ? (isCorrect ? 'correct' : 'wrong') : null">
            <span v-if="!isCorrect" class="visually-hidden">{{ t('soundQuiz.answerWas') }}</span>
            <ThaiText>{{ target.char }}</ThaiText>{{ ` ${showRoman ? `${target.nameRoman} · ` : ''}${meaning(target.id)}` }}
            <PlayButton v-if="!isCorrect" icon :item-id="target.id" :label="t('gameUi.hearAnswer', { name: target.nameRoman })" :show-note="false" />
          </FeedbackLine>
        </div>
        <QuizOptions :options="options" :chosen="chosen" :correct="chosen ? question.targetId : null" :label="t('gameUi.answers')" @choose="choose" />
        <div class="game__actions">
          <NextButton v-if="chosen" :key="index" @next="next" />
        </div>
      </template>
    </GameFrame>
  </div>
</template>
