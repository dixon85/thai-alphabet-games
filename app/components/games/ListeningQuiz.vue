<script setup lang="ts">
import { letters, letterById } from '#content/letters'
import { letterQuestions, type Question } from '~/utils/questions'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import { soundItem } from '~/utils/typingSound'

// Hear a letter's name and pick the letter. Letters that sound the same are never offered against each other.
const props = withDefaults(defineProps<GameProps>(), { mode: 'freestyle', count: 10, unitId: null })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const showRoman = useRomanisation()
const session = useGameSession('listening-quiz', props)
const { canPlay, voicesLoaded, play } = useAudio()

// Freestyle plays at a difficulty level (remembered); lessons always use the full name and 4 choices.
const freestyle = props.mode === 'freestyle'
const level = useGameOption<Level>('listening-quiz', 'level', 'medium', { remember: () => freestyle, allowed: LEVELS })
interface Config { variant: 'full' | 'bare', choices: number, lookAlike: boolean }
const LEVEL_CONFIG: Record<Level, Config> = {
  easy: { variant: 'full', choices: 3, lookAlike: false },
  medium: { variant: 'full', choices: 4, lookAlike: true },
  hard: { variant: 'bare', choices: 4, lookAlike: true },
  expert: { variant: 'bare', choices: 6, lookAlike: true },
}
const config = computed<Config>(() => (freestyle ? LEVEL_CONFIG[level.value] : { variant: 'full', choices: 4, lookAlike: !!props.lookAlike }))
const variant = computed(() => config.value.variant)
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const summary = computed(() => t(`difficulty.${level.value}`))

const pool = computed(() => props.pool ?? letters.filter(l => !l.obsolete).map(l => l.id))
const questions = ref<Question[]>([])
const index = ref(0)
const chosen = ref<string | null>(null)
const started = ref(false)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
const mounted = ref(false)
let advanceTimer: ReturnType<typeof setTimeout> | undefined
function stop() {
  clearTimeout(advanceTimer)
  if (import.meta.client) window.speechSynthesis?.cancel()
}
const roundStatus = computed(() => (finished.value || !questions.value.length ? undefined : t('gameUi.progress', { n: Math.min(index.value + 1, questions.value.length), total: questions.value.length })))

const unavailable = computed(() => mounted.value && voicesLoaded.value && pool.value.length > 0 && !canPlay(pool.value[0]!))

function build() {
  clearTimeout(advanceTimer)
  session.reset()
  questions.value = letterQuestions({ pool: pool.value, focus: props.focus, weak: props.weak, count: props.count, excludeSameSound: true, lookAlike: config.value.lookAlike, options: config.value.choices })
  index.value = 0
  chosen.value = null
  finished.value = null
  started.value = false
}

onMounted(() => {
  mounted.value = true
  if (props.mode !== 'freestyle') build()
})

// Start (and Play again) are clicks, so the first name can be spoken straight away.
function startRound() {
  build()
  begin()
}

const question = computed(() => questions.value[index.value])
const target = computed(() => (question.value ? letterById.get(question.value.targetId) : undefined))

function speakTarget() {
  const l = target.value
  if (!l) return
  void play(variant.value === 'bare' ? soundItem(l.id) : l.id)
}

// Audio must start from a user action, so the first question waits for Play.
function begin() {
  started.value = true
  speakTarget()
}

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
  speakTarget()
}

onBeforeUnmount(() => clearTimeout(advanceTimer))

// Keys: any key starts the round and plays the first name (a key press, like a click, lets the browser play
// sound); Space plays the name again while the question waits for an answer. Once answered, the Next button
// takes the keys. Enter or Space on a focused button is left to that button, except Space while answering,
// which always replays (options answer to Enter, a click or their number key).
const likely = useLikelyInput()
const IGNORED = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape', 'ContextMenu', 'OS', 'Fn'])
function onKey(e: KeyboardEvent) {
  if (phase.value !== 'playing' || finished.value || !question.value) return
  if (IGNORED.has(e.key) || /^F\d+$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const el = e.target as HTMLElement | null
  if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) return
  if (!started.value) {
    if (el?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return
    e.preventDefault()
    begin()
  }
  else if (e.key === ' ' && !chosen.value) {
    e.preventDefault()
    speakTarget()
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const options = computed(() => question.value?.optionIds.map(id => ({ id, thai: letterById.get(id)!.char })) ?? [])
const isCorrect = computed(() => chosen.value !== null && chosen.value === question.value?.targetId)
const barStats = computed(() => [{ text: `✓ ${session.correct.value}`, label: t('gameUi.rightSoFar', { n: session.correct.value }) }])
const chosenLetter = computed(() => (chosen.value ? letterById.get(chosen.value) : undefined))
</script>

<template>
  <div class="game">
    <div v-if="unavailable" class="notice">
      <p>{{ t('audio.noVoiceHelp') }}</p>
      <p>{{ t('listeningQuiz.needsSound') }}</p>
      <p><NuxtLink :to="localePath('/help/thai-voice')">{{ t('audio.howToAdd') }}</NuxtLink></p>
    </div>

    <GameFrame v-model:phase="phase" game-key="listeningQuiz" :summary="summary" :status="roundStatus" :stats="barStats" @start="startRound" @quit="stop">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="level" game-key="listeningQuiz" />
      </template>

      <GameResult
        v-if="finished"
        :attempts="finished.outcome.attempts"
        :headline="t('gameUi.correctOf', { correct: finished.outcome.correct, total: finished.outcome.total })"
        :is-best="finished.isBest"
        :level-label="freestyle ? t(`difficulty.${level}`) : undefined"
        :best-text="finished.best !== undefined ? t('gameUi.bestAt', { best: finished.best, level: t(`difficulty.${level}`) }) : undefined"
        :hide-again="mode !== 'freestyle'"
        @again="startRound"
      />

      <template v-else-if="!started">
        <p class="game__question">{{ t('listeningQuiz.intro') }}</p>
        <p class="listen__row">
          <button type="button" class="btn btn--primary" @click="begin"><span aria-hidden="true">▶</span> {{ t('listeningQuiz.start') }}</button>
          <span v-if="likely === 'keys'" class="listen__hint">{{ t('gameUi.anyKey') }}</span>
        </p>
      </template>

      <template v-else-if="question && target">
        <ProgressBar hide-label :current="index + 1" :total="questions.length" />
        <p class="listen__row">
          <button type="button" class="btn listen" @click="speakTarget">
            <span aria-hidden="true" class="listen__icon">🔊</span> {{ t('listeningQuiz.playAgain') }}
          </button>
          <span v-if="likely === 'keys' && !chosen" class="listen__hint">{{ t('listeningQuiz.spaceHint') }}</span>
        </p>
        <div class="game__say">
          <p v-if="!chosen" class="game__question">{{ t('listeningQuiz.whichLetter') }}</p>
          <!-- One line: "✗ ฬ lɔɔ jù-laa 🔊 · yours ณ 🔊", to hear the two side by side. -->
          <FeedbackLine compact :state="chosen ? (isCorrect ? 'correct' : 'wrong') : null">
            <span class="visually-hidden">{{ t('listeningQuiz.itWas') }}</span>
            <ThaiText>{{ target.char }}</ThaiText>{{ showRoman ? ` ${target.nameRoman}` : '' }}
            <template v-if="!isCorrect && chosenLetter">
              <PlayButton icon :item-id="target.id" :label="t('gameUi.hearAnswer', { name: target.nameRoman })" :show-note="false" />
              {{ `· ${t('listeningQuiz.yours')} ` }}<ThaiText>{{ chosenLetter.char }}</ThaiText>
              <PlayButton icon :item-id="chosenLetter.id" :label="t('listeningQuiz.hearYours', { name: chosenLetter.nameRoman })" :show-note="false" />
            </template>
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

<style scoped lang="scss">
.listen__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2 $space-3;
  margin: 0;
}

.listen__hint {
  color: var(--muted);
  font-size: $text-sm;
}

.listen {
  min-height: 64px;
  font-size: $text-lg;

  &__icon {
    font-size: $text-xl;
  }
}
</style>
