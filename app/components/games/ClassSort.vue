<script setup lang="ts">
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import type { ConsonantClass } from '#shared/types/content'
import { letters, letterById } from '#content/letters'
import { pickTargets } from '~/utils/questions'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'

// Sort letters into mid, high and low class. Untimed by default; a 45-second challenge is opt-in in freestyle.
const props = withDefaults(defineProps<GameProps & { showHelp?: boolean }>(), { mode: 'freestyle', count: 20, unitId: null, showHelp: true })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const showRoman = useRomanisation()
const session = useGameSession('class-sort', props)

// Freestyle plays at a difficulty level (remembered). Lessons and practice are always untimed.
const freestyle = props.mode === 'freestyle'
const level = useGameOption<Level>('class-sort', 'level', 'medium', { remember: () => freestyle, allowed: LEVELS })
interface Config { count: number, common: boolean, seconds: number | null, penalty: number }
const LEVEL_CONFIG: Record<Level, Config> = {
  easy: { count: 10, common: true, seconds: null, penalty: 0 },
  medium: { count: 20, common: false, seconds: null, penalty: 0 },
  hard: { count: 0, common: false, seconds: 60, penalty: 0 },
  expert: { count: 0, common: false, seconds: 45, penalty: 3 },
}
const config = computed<Config>(() => (freestyle ? LEVEL_CONFIG[level.value] : { count: props.count, common: false, seconds: null, penalty: 0 }))
const timed = computed(() => config.value.seconds !== null)
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const barStats = computed(() => [
  ...(timed.value ? [{ text: `⏱ ${secondsLeft.value}s`, label: t('classSort.secondsLeft', { seconds: secondsLeft.value }) }] : []),
  { text: `✓ ${session.correct.value}`, label: t('gameUi.rightSoFar', { n: session.correct.value }) },
])
const summary = computed(() => t(`difficulty.${level.value}`))

const pool = computed(() => props.pool ?? letters.filter(l => !config.value.common || (!l.rare && !l.obsolete)).map(l => l.id))
const queue = ref<string[]>([])
const index = ref(0)
const chosen = ref<ConsonantClass | null>(null)
const running = ref(false)
const secondsLeft = ref(0)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
// Timed levels play from a long queue against the clock, so "1 of 200" would mean nothing: the clock is the progress.
const roundStatus = computed(() => (finished.value || !queue.value.length || timed.value ? undefined : t('gameUi.progress', { n: Math.min(index.value + 1, queue.value.length), total: queue.value.length })))
let advanceTimer: ReturnType<typeof setTimeout> | undefined
let clock: ReturnType<typeof setInterval> | undefined

function stopTimers() {
  clearTimeout(advanceTimer)
  clearInterval(clock)
}

function start() {
  stopTimers()
  session.reset()
  // Timed mode needs a long queue; untimed asks `count` letters.
  queue.value = pickTargets({ pool: pool.value, focus: props.focus, weak: props.weak, count: timed.value ? 200 : config.value.count })
  index.value = 0
  chosen.value = null
  finished.value = null
  running.value = !timed.value
  secondsLeft.value = config.value.seconds ?? 0
}

function startClock() {
  running.value = true
  clearInterval(clock)
  clock = setInterval(() => {
    secondsLeft.value -= 1
    if (secondsLeft.value <= 0) end()
  }, 1000)
}

onMounted(() => {
  if (props.mode !== 'freestyle') start()
})

// Start and Play again are the go signal, so a timed round's clock starts at once.
function startRound() {
  start()
  if (timed.value) startClock()
}
onBeforeUnmount(stopTimers)

const letter = computed(() => {
  const id = queue.value[index.value]
  return id ? letterById.get(id) : undefined
})

function choose(cls: ConsonantClass) {
  if (!letter.value || chosen.value || !running.value || pause.paused.value) return
  const ok = cls === letter.value.class
  session.record(letter.value.id, ok)
  // Expert: a wrong answer costs seconds off the clock.
  if (!ok && timed.value && config.value.penalty) {
    secondsLeft.value = Math.max(0, secondsLeft.value - config.value.penalty)
    if (secondsLeft.value <= 0) {
      end()
      return
    }
  }
  if (timed.value && ok) {
    advance()
    return
  }
  chosen.value = cls
  if (ok) advanceTimer = setTimeout(advance, 900)
}

function advance() {
  clearTimeout(advanceTimer)
  if (!timed.value && index.value + 1 >= queue.value.length) {
    end()
    return
  }
  index.value += 1
  chosen.value = null
}

// Timed levels only (an untimed round has no clock to stop): Esc, the bar's Pause, a hidden tab (the
// countdown used to keep running), or 2 minutes without input.
const pause = useGamePause({
  active: () => timed.value && running.value && !finished.value,
  onPause: () => clearInterval(clock),
  onResume: () => startClock(),
})
function restart() {
  pause.resume()
  startRound()
}

function end() {
  stopTimers()
  running.value = false
  finished.value = session.finish(session.correct.value, { level: freestyle ? level.value : undefined })
  emit('complete', finished.value.outcome)
}


const accuracyText = computed(() => {
  const f = finished.value
  if (!f || f.outcome.total === 0) return undefined
  return t('gameUi.accuracy', { percent: Math.round((f.outcome.correct / f.outcome.total) * 100) })
})
</script>

<template>
  <div class="game">
    <GameFrame
      v-model:phase="phase"
      game-key="classSort"
      :summary="summary"
      :status="roundStatus"
      :stats="barStats"
      :pausable="timed && running && !finished"
      :paused="pause.paused.value"
      :pause-reason="pause.reason.value"
      @start="startRound"
      @quit="stopTimers"
      @pause="pause.toggle"
      @restart="restart"
    >
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="level" game-key="classSort" />
      </template>

      <GameResult
        v-if="finished"
        :attempts="finished.outcome.attempts"
        :headline="t('gameUi.correctOf', { correct: finished.outcome.correct, total: finished.outcome.total })"
        :detail="accuracyText"
        :is-best="finished.isBest"
        :level-label="freestyle ? t(`difficulty.${level}`) : undefined"
        :best-text="finished.best !== undefined ? t('gameUi.bestAt', { best: finished.best, level: t(`difficulty.${level}`) }) : undefined"
        :hide-again="mode !== 'freestyle'"
        @again="startRound"
      />
      <template v-else-if="letter">
        <ProgressBar v-if="!timed" hide-label :current="index + 1" :total="queue.length" />
        <ThaiText as="p" class="game__prompt">{{ letter.char }}</ThaiText>
        <div class="game__say">
          <p v-if="!chosen" class="game__question">{{ t('classSort.whichClass') }}</p>
          <!-- One line: "✗ ก gɔɔ gài · mid class 🔊". The chant goes below the buttons. -->
          <FeedbackLine compact :state="chosen ? (chosen === letter.class ? 'correct' : 'wrong') : null">
            <!-- Spaces are written out: Vue drops a line break between an element and the next. -->
            <ThaiText>{{ letter.char }}</ThaiText>{{ `${showRoman ? ` ${letter.nameRoman}` : ''} · ${t(`content.class.${letter.class}`).toLowerCase()}` }}
            <PlayButton v-if="chosen !== letter.class" icon :item-id="letter.id" :label="t('gameUi.hearAnswer', { name: letter.nameRoman })" :show-note="false" />
          </FeedbackLine>
        </div>
        <ClassButtons :chosen="chosen" :correct="chosen ? letter.class : null" :label="t('classSort.whichClass')" @choose="choose" />
        <!-- After a mistake only, where Next sits: the chant for the right class, the letter's word highlighted. -->
        <p v-if="chosen && chosen !== letter.class" class="chant-hint">
          {{ t('classSort.remember') }}
          <ClassChant v-if="letter.class !== 'low'" :cls="letter.class" :letter="letter.char" />
          <template v-else>{{ t('classSort.lowHint') }}</template>
        </p>
        <div class="game__actions">
          <NextButton v-if="chosen && chosen !== letter.class" :key="index" @next="advance" />
        </div>
      </template>
    </GameFrame>

    <!-- Its own card under the game, on the start and results screens (hidden while answering). -->
    <ClassMnemonics v-if="showHelp" v-show="phase === 'ready' || !!finished" />

  </div>
</template>

<style scoped lang="scss">
.chant-hint {
  display: grid;
  justify-items: center;
  gap: $space-1;
  margin: 0;
  color: var(--muted);
  font-size: $text-sm;

  :deep(.chant__words) {
    color: var(--ink);
    font-size: $text-lg;
  }
}

.timer {
  margin: 0;
  font-family: $font-display;
  font-size: $text-xl;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}


</style>
