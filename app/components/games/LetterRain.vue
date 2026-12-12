<script setup lang="ts">
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import { letters, letterById } from '#content/letters'
import { KEDMANEE_ROWS, thaiCharFromEvent } from '~/utils/kedmanee'
import { isCombining } from '~/utils/thaiText'
import { newId } from '~/utils/id'
import { pick } from '~/utils/random'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { InputMethod } from '~/utils/inputMethod'

// Type the falling letters before they land. Calm mode (the default, and always in lessons, and under
// reduced motion) lets letters rest at the bottom until typed, with no lives to lose. Played in practice, not graded.
const props = withDefaults(defineProps<GameProps>(), { mode: 'freestyle', count: 30, unitId: null })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const session = useGameSession('letter-rain', props)
// Bests are kept apart for typing and tapping; key hints use the learner's own key names.
const tally = useInputTally()
const { keyName } = useKeyLabels()
const levelLabel = computed(() => t('gameUi.levelInput', { level: t(`difficulty.${difficulty.value}`), input: t(`inputMethod.${tally.method.value}`) }))

type PoolId = 'home' | 'unshifted' | 'consonants'
// Freestyle plays at a difficulty level (remembered). Lessons and practice always play calm with their own
// letters. Key hints and the on-screen keyboard are preferences, not difficulty (Expert has no hints).
const freestyle = props.mode === 'freestyle'
const remember = () => freestyle
const difficulty = useGameOption<Level>('letter-rain', 'level', 'easy', { remember, allowed: LEVELS })
interface Config { pool: PoolId, calm: boolean, fallSeconds: number, hints: boolean }
/** Fall time is how long a letter takes from top to floor, the same on every screen size. */
const LEVEL_CONFIG: Record<Level, Config> = {
  easy: { pool: 'home', calm: true, fallSeconds: 6, hints: true },
  medium: { pool: 'unshifted', calm: true, fallSeconds: 6, hints: true },
  hard: { pool: 'unshifted', calm: false, fallSeconds: 8, hints: true },
  expert: { pool: 'consonants', calm: false, fallSeconds: 6, hints: false },
}
const config = computed<Config>(() => (freestyle ? LEVEL_CONFIG[difficulty.value] : { pool: 'home', calm: true, fallSeconds: 6, hints: true }))
/** The fastest a challenge gets: hard, never impossible. */
const MIN_FALL_SECONDS = 2.5
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const hintsPref = useGameOption('letter-rain', 'hints', true, { remember })
const hints = computed(() => config.value.hints && hintsPref.value)
const showKeyboard = useGameOption('letter-rain', 'keyboard', false, { remember })
const calm = computed(() => config.value.calm)
const poolId = computed(() => config.value.pool)
const summary = computed(() => [
  t(`difficulty.${difficulty.value}`),
  showKeyboard.value && t('letterRain.showKeyboard'),
].filter(Boolean).join(' · '))

const POOLS: Record<PoolId, string[]> = {
  home: [...'ฟหกดเาสวง'],
  unshifted: KEDMANEE_ROWS.flat().map(k => k[1]).filter(c => /[ก-ไ]/u.test(c) && !isCombining(c) && c !== 'ๅ'),
  consonants: letters.map(l => l.char),
}
const chars = computed(() => (props.pool ? props.pool.map(id => letterById.get(id)?.char).filter((c): c is string => !!c) : POOLS[poolId.value]))

/** `y` is how far down the letter is: 0 at the top, 1 resting on the floor (negative while entering). */
interface Drop { id: string, char: string, x: number, y: number }
const drops = ref<Drop[]>([])
const popped = ref<Drop[]>([])
const area = ref<HTMLElement | null>(null)
const keyboard = ref<{ $el: HTMLElement } | null>(null)

// The play area takes the screen height left after the game bar and stats above it and the on-screen keyboard
// below it, so letters, floor and keys are all visible without scrolling.
const areaHeight = ref(360)
function fitArea() {
  const el = area.value
  if (!el) return
  const stage = el.closest('.game__stage') as HTMLElement | null
  const above = stage ? el.getBoundingClientRect().top - stage.getBoundingClientRect().top : 0
  const kb = keyboard.value?.$el?.offsetHeight ?? 0
  areaHeight.value = Math.round(Math.min(560, Math.max(220, window.innerHeight - above - kb - 48)))
}
// Letters shrink a little on short play areas (72px tall at most, 52px at least), so they crowd less.
const dropSize = computed(() => Math.round(Math.min(72, Math.max(52, areaHeight.value * 0.16))))
/** Pixels a letter travels from the top to resting on the floor. */
const travel = computed(() => Math.max(1, areaHeight.value - dropSize.value))
watch([area, () => keyboard.value], () => void nextTick(fitArea), { flush: 'post' })
const MAX_LIVES = 3
const score = ref(0)
const lives = ref(MAX_LIVES)
/** Letters cleared (score counts combo points in challenge). */
const cleared = ref(0)
/** Keys that matched nothing on screen. */
const misses = ref(0)
/** Letters in a row without a wrong key; challenge scores more as it grows. */
const streak = ref(0)
const bestStreak = ref(0)
const multiplier = computed(() => Math.min(5, 1 + Math.floor(streak.value / 5)))
const missFlash = ref(false)
let missTimer: ReturnType<typeof setTimeout> | undefined
const running = ref(false)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
const reducedMotion = ref(false)

let raf = 0
let last = 0
let spawnIn = 0
/** Seconds from top to floor right now; challenges shorten it every 10 letters. */
let fallSeconds = 6

const level = computed(() => 1 + Math.floor(cleared.value / 10))
const MAX_CALM_DROPS = 5

function reset() {
  cancelAnimationFrame(raf)
  session.reset()
  tally.reset()
  drops.value = []
  popped.value = []
  score.value = 0
  lives.value = MAX_LIVES
  cleared.value = 0
  misses.value = 0
  streak.value = 0
  bestStreak.value = 0
  fallSeconds = config.value.fallSeconds
  spawnIn = 0
  running.value = false
  finished.value = null
}

function start() {
  reset()
  running.value = true
  last = performance.now()
  raf = requestAnimationFrame(loop)
}

function spawn() {
  // Spread drops across the width: avoid the last column used, and any column whose letter is still
  // near the top, so short screens don't stack letters on top of each other.
  const crowded = drops.value.filter(d => d.y < 0.35).map(d => d.x)
  const prev = drops.value[drops.value.length - 1]?.x ?? -1
  let x = Math.random()
  for (let tries = 0; tries < 6 && (Math.abs(x - prev) < 0.15 || crowded.some(c => Math.abs(c - x) < 0.18)); tries++) x = Math.random()
  const entering = -dropSize.value / travel.value
  drops.value.push({ id: newId(), char: pick(chars.value), x, y: calm.value && reducedMotion.value ? 1 : entering })
}

function loop(time: number) {
  if (!running.value || paused.value) return
  const dt = Math.min(0.05, (time - last) / 1000)
  last = time

  spawnIn -= dt
  const spawnEvery = calm.value ? 1.2 : Math.max(0.55, 1.6 * 0.88 ** (level.value - 1))
  if (spawnIn <= 0 && (!calm.value || drops.value.length < MAX_CALM_DROPS)) {
    spawn()
    spawnIn = spawnEvery
  }

  // Progress per second is 1 / fall time, so a letter takes the same time to land on every screen.
  const fall = dt / fallSeconds
  const kept: Drop[] = []
  for (const d of drops.value) {
    const y = d.y + fall
    if (y >= 1) {
      if (calm.value) {
        kept.push({ ...d, y: 1 })
      }
      else {
        lives.value -= 1
      }
    }
    else {
      kept.push({ ...d, y })
    }
  }
  drops.value = kept

  if (!calm.value && lives.value <= 0) return end()
  raf = requestAnimationFrame(loop)
}

function hit(char: string, method: InputMethod) {
  if (!running.value || paused.value) return
  tally.count(method)
  const matches = drops.value.filter(d => d.char === char)
  if (matches.length === 0) {
    // A key that matches nothing: it flashes and counts against accuracy; in challenge it also ends the combo.
    misses.value += 1
    streak.value = 0
    missFlash.value = true
    clearTimeout(missTimer)
    missTimer = setTimeout(() => (missFlash.value = false), 250)
    return
  }
  const lowest = matches.reduce((a, b) => (a.y > b.y ? a : b))
  drops.value = drops.value.filter(d => d.id !== lowest.id)
  popped.value = [...popped.value, lowest]
  setTimeout(() => (popped.value = popped.value.filter(d => d.id !== lowest.id)), 350)
  cleared.value += 1
  streak.value += 1
  bestStreak.value = Math.max(bestStreak.value, streak.value)
  score.value += calm.value ? 1 : multiplier.value
  if (!calm.value && cleared.value % 10 === 0) fallSeconds = Math.max(MIN_FALL_SECONDS, fallSeconds / 1.18)
  if (calm.value && cleared.value >= props.count) end()
}

function end() {
  cancelAnimationFrame(raf)
  running.value = false
  finished.value = session.finish(score.value, { level: freestyle ? difficulty.value : undefined, input: tally.method.value })
  emit('complete', finished.value.outcome)
}

const frame = ref<{ quit: () => void } | null>(null)
// Quit and Restart from the pause menu. Nothing is recorded for an unfinished round.
function stop() {
  cancelAnimationFrame(raf)
  running.value = false
  drops.value = []
}
function restart() {
  stop()
  start()
}

// Esc, the bar's Pause, a hidden tab (the letters used to start falling again the moment you came back), or
// 2 minutes without a key press.
const pause = useGamePause({
  active: () => running.value,
  onPause: () => cancelAnimationFrame(raf),
  onResume: () => {
    last = performance.now()
    raf = requestAnimationFrame(loop)
  },
})
const paused = pause.paused

// Enter starts a round (in freestyle the ready card's Enter belongs to GameFrame). While letters fall, every
// key is typed, so shortcuts (R, 1–4, ?) wait.
useEnterKey(start, () => !running.value && !finished.value && phase.value === 'playing')
useTypingKeys(() => running.value && !paused.value)

function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  if (!running.value) return
  const char = thaiCharFromEvent(e)
  if (char === null || char === ' ') return
  e.preventDefault()
  hit(char, 'keys')
}

onMounted(() => {
  window.addEventListener('resize', fitArea)
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce'
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', fitArea)
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKeydown)
})

const hearts = computed(() => '●'.repeat(Math.max(0, lives.value)) + '○'.repeat(Math.max(0, MAX_LIVES - lives.value)))
const accuracyPct = computed(() => (cleared.value + misses.value ? Math.round((100 * cleared.value) / (cleared.value + misses.value)) : 100))
const resultDetail = computed(() => [
  t('letterRain.accuracy', { pct: accuracyPct.value }),
  !calm.value && t('letterRain.bestCombo', { n: bestStreak.value }),
].filter(Boolean).join(' · '))
const barStats = computed(() => [
  { text: t('letterRain.pts', { n: score.value }), label: t('letterRain.scoreLabel', { n: score.value }) },
  ...(calm.value
    ? [{ text: t('letterRain.toGoShort', { n: Math.max(0, props.count - cleared.value) }), label: t('letterRain.toGoLabel', { n: Math.max(0, props.count - cleared.value) }) }]
    : [
        { text: hearts.value, label: t('letterRain.livesLabel', { n: lives.value }) },
        { text: `×${multiplier.value}`, label: t('letterRain.comboLabel', { n: multiplier.value }) },
      ]),
])
const waiting = computed(() => drops.value.map(d => d.char).join(' '))
</script>

<template>
  <div class="game">
    <GameFrame ref="frame" v-model:phase="phase" class="rain-stage" game-key="letterRain" :summary="summary" :stats="phase === 'playing' && !finished ? barStats : []" :pausable="running" :paused="paused" :pause-reason="pause.reason.value" @start="start" @quit="stop" @pause="pause.toggle" @restart="restart">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="difficulty" game-key="letterRain" />
        <!-- Preferences, not difficulty. -->
        <div class="game__checks">
          <label class="check"><input id="lr-hints" v-model="hintsPref" type="checkbox" :disabled="!config.hints"> {{ t('letterRain.hints') }}</label>
          <label class="check"><input id="lr-keyboard" v-model="showKeyboard" type="checkbox"> {{ t('letterRain.showKeyboard') }}</label>
        </div>
      </template>

      <div ref="area" class="rain" :class="{ 'rain--calm': calm, 'rain--miss': missFlash }" :style="{ 'height': `${areaHeight}px`, '--drop': `${dropSize}px` }">
        <div class="rain__floor" aria-hidden="true" />
        <span
          v-for="d in drops"
          :key="d.id"
          class="drop"
          :style="{ transform: `translate(calc(${d.x} * (100cqw - var(--drop))), ${d.y * travel}px)` }"
          aria-hidden="true"
        >
          <span lang="th">{{ d.char }}</span>
          <small v-if="hints">{{ keyName(d.char).replace('Shift + ', '⇧') }}</small>
        </span>
        <span
          v-for="d in popped"
          :key="`p-${d.id}`"
          class="drop drop--pop"
          :style="{ transform: `translate(calc(${d.x} * (100cqw - var(--drop))), ${d.y * travel}px)` }"
          aria-hidden="true"
        ><span lang="th">{{ d.char }}</span></span>

        <div v-if="!running" class="rain__overlay">
          <GameResult
            v-if="finished"
            :headline="t('letterRain.done', { score: finished.outcome.score })"
            :detail="resultDetail"
            :is-best="finished.isBest"
            :level-label="freestyle ? levelLabel : undefined"
            :best-text="finished.best !== undefined ? t('gameUi.bestAt', { best: finished.best, level: levelLabel }) : undefined"
            :hide-again="mode !== 'freestyle'"
            @again="start"
          />
          <template v-else>
            <p>{{ calm ? t('letterRain.introCalm', { count }) : t('letterRain.introChallenge') }}</p>
            <button type="button" class="btn btn--primary" @click="start">{{ t('gameUi.start') }}</button>
          </template>
        </div>
      </div>
      <p class="visually-hidden" aria-live="off">{{ t('letterRain.waiting', { letters: waiting }) }}</p>
    </GameFrame>

    <KeyboardKedmanee v-if="showKeyboard && phase === 'playing'" v-show="!paused" ref="keyboard" dock @press="hit($event, 'screen')" />
  </div>
</template>

<style scoped lang="scss">
.rain-stage {
  padding-inline: $space-3;
}

.rain {
  position: relative;
  transition: box-shadow 0.15s;

  // A wrong key: a quick red edge, no sound or shake.
  &--miss {
    box-shadow: inset 0 0 0 3px var(--bad);
  }

  container-type: inline-size;
  width: 100%;
  height: 360px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: $radius-card;
  background: linear-gradient(var(--surface), var(--bg));

  &__floor {
    position: absolute;
    inset: auto 0 0;
    height: 6px;
    background: var(--bad);
  }

  &--calm &__floor {
    background: var(--line);
  }

  &__overlay {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: $space-3;
    padding: $space-4;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    text-align: center;
  }
}

.drop {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  justify-items: center;
  width: var(--drop, 3.5rem);
  font-size: calc(var(--drop, 72px) * 0.53);
  font-weight: 700;
  line-height: 1.15;
  will-change: transform;

  small {
    font-family: $font-display;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--muted);
  }

  &--pop {
    color: var(--good);
    animation: pop 0.35s forwards;
  }
}

@keyframes pop {
  to {
    opacity: 0;
    scale: 1.8;
  }
}
</style>
