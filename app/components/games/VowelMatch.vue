<script setup lang="ts">
import type { GamePhase } from '~/utils/gameFrame'
import { vowelById } from '#content/vowels'
import { letterByChar } from '#content/letters'
import { matchableVowels, vowelOnConsonant, vowelQuestions, VOWEL_CARRIERS, type Question } from '~/utils/questions'
import { LEVELS, type Level } from '~/utils/difficulty'
import { pick } from '~/utils/random'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'

// Read a vowel written around ก and pick its sound and length.
const props = withDefaults(defineProps<GameProps>(), { mode: 'freestyle', count: 10, unitId: null })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const session = useGameSession('vowel-match', props)

// Freestyle plays at a difficulty level (remembered); lessons use all their vowels on ก with 4 choices.
const freestyle = props.mode === 'freestyle'
const level = useGameOption<Level>('vowel-match', 'level', 'medium', { remember: () => freestyle, allowed: LEVELS })
interface Config { longOnly: boolean, choices: number, partner: boolean, carriers: boolean }
const LEVEL_CONFIG: Record<Level, Config> = {
  easy: { longOnly: true, choices: 3, partner: false, carriers: false },
  medium: { longOnly: false, choices: 4, partner: false, carriers: false },
  hard: { longOnly: false, choices: 4, partner: true, carriers: false },
  expert: { longOnly: false, choices: 4, partner: true, carriers: true },
}
const config = computed<Config>(() => (freestyle ? LEVEL_CONFIG[level.value] : { longOnly: false, choices: 4, partner: false, carriers: false }))
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
// The consonant each question's vowel is written on: ก, or at Expert a different common consonant each time.
const carriers = ref<string[]>([])
const carrier = computed(() => carriers.value[index.value] ?? 'ก')
const initial = computed(() => letterByChar.get(carrier.value)?.initial ?? 'g')

const barStats = computed(() => [{ text: `✓ ${session.correct.value}`, label: t('gameUi.rightSoFar', { n: session.correct.value }) }])
const summary = computed(() => t(`difficulty.${level.value}`))
const pool = computed(() => props.pool ?? matchableVowels.filter(v => !config.value.longOnly || v.length === 'long').map(v => v.id))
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
  questions.value = vowelQuestions({ pool: pool.value, focus: props.focus, weak: props.weak, count: props.count, choices: config.value.choices, partner: config.value.partner })
  carriers.value = questions.value.map(() => (config.value.carriers ? pick(VOWEL_CARRIERS) : 'ก'))
  index.value = 0
  chosen.value = null
  finished.value = null
}

onMounted(() => {
  if (props.mode !== 'freestyle') start()
})
onBeforeUnmount(() => clearTimeout(advanceTimer))

const question = computed(() => questions.value[index.value])
const target = computed(() => (question.value ? vowelById.get(question.value.targetId) : undefined))
const options = computed(() => question.value?.optionIds.map((id) => {
  const v = vowelById.get(id)!
  return { id, label: `${initial.value}${v.roman}`, sub: t(`content.length.${v.length}`) }
}) ?? [])

// Two vowels can share a sound and length (ใ and ไ); either counts as right.
const isRight = (id: string) => {
  const a = vowelById.get(id)
  const b = target.value
  return !!a && !!b && a.roman === b.roman && a.length === b.length
}

function choose(id: string) {
  if (!question.value || chosen.value) return
  chosen.value = id
  session.record(question.value.targetId, isRight(id))
  if (isRight(id)) advanceTimer = setTimeout(next, 1200)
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

</script>

<template>
  <div class="game">
    <GameFrame v-model:phase="phase" game-key="vowelMatch" :summary="summary" :status="roundStatus" :stats="barStats" @start="start" @quit="stop">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="level" game-key="vowelMatch" />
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
        <ThaiText as="p" class="game__prompt">{{ vowelOnConsonant(target, carrier) }}</ThaiText>
        <div class="game__say">
          <p v-if="!chosen" class="game__question">{{ t('vowelMatch.question') }}</p>
          <!-- One line: "✗ กา gaa · long 🔊". -->
          <FeedbackLine compact :state="chosen ? (isRight(chosen) ? 'correct' : 'wrong') : null">
          <span v-if="chosen && !isRight(chosen)" class="visually-hidden">{{ t('soundQuiz.answerWas') }}</span>
          <ThaiText>{{ vowelOnConsonant(target, carrier) }}</ThaiText>{{ ` ${initial}${target.roman} · ${t(`content.length.${target.length}`).toLowerCase()}` }}
          <PlayButton v-if="chosen && !isRight(chosen)" icon :item-id="target.id" :label="t('gameUi.hearAnswer', { name: target.roman })" :show-note="false" />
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
