<script setup lang="ts">
import type { GamePhase } from '~/utils/gameFrame'
import { letters, letterById } from '#content/letters'
import { memoryBoard, type MemoryCard } from '~/utils/questions'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import { LEVELS, type Level } from '~/utils/difficulty'

// Pair each letter with its picture word. Played in set practice but not graded.
const props = withDefaults(defineProps<GameProps & { pairs?: 6 | 8 | 12 }>(), { mode: 'freestyle', unitId: null, pairs: 6 })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const session = useGameSession('memory', props)

// Freestyle plays at a difficulty level (remembered): more pairs, and at Expert the second card of each
// pair is the letter's romanised name instead of its picture. Lessons pass the number of pairs.
const freestyle = props.mode === 'freestyle'
const level = useGameOption<Level>('memory', 'level', 'easy', { remember: () => freestyle, allowed: LEVELS })
const LEVEL_PAIRS: Record<Level, 6 | 8 | 12> = { easy: 6, medium: 8, hard: 12, expert: 12 }
const pairs = computed(() => (freestyle ? LEVEL_PAIRS[level.value] : props.pairs))
const namesOnly = computed(() => freestyle && level.value === 'expert')
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const summary = computed(() => t(`difficulty.${level.value}`))

const pool = computed(() => props.pool ?? letters.filter(l => !l.obsolete).map(l => l.id))
const cards = ref<MemoryCard[]>([])
const open = ref<number[]>([])
const matched = ref<Set<string>>(new Set())
const moves = ref(0)
const busy = ref(false)
const lastMatch = ref<string | null>(null)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
const allFound = ref(false)
let flipBack: ReturnType<typeof setTimeout> | undefined
const stop = () => clearTimeout(flipBack)
// While the finished board is held, the game bar says so (no extra line that would push the board down).
const roundStatus = computed(() => (allFound.value ? t('memory.allFound') : finished.value || !cards.value.length ? undefined : t('memory.status', { found: matched.value.size, total: cards.value.length / 2, moves: moves.value })))

function start() {
  clearTimeout(flipBack)
  session.reset()
  cards.value = memoryBoard(pool.value, Math.min(pairs.value, pool.value.length))
  open.value = []
  matched.value = new Set()
  moves.value = 0
  busy.value = false
  lastMatch.value = null
  finished.value = null
  allFound.value = false
}

onMounted(() => {
  if (props.mode !== 'freestyle') start()
})
onBeforeUnmount(() => clearTimeout(flipBack))

function showResult() {
  if (finished.value || !allFound.value) return
  clearTimeout(flipBack)
  allFound.value = false
  busy.value = false
  finished.value = session.finish(moves.value, { level: freestyle ? level.value : undefined })
  emit('complete', finished.value.outcome)
}
function onSkipKey(e: KeyboardEvent) {
  if (allFound.value && !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) showResult()
}
onMounted(() => window.addEventListener('keydown', onSkipKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onSkipKey))

const isUp = (i: number) => open.value.includes(i) || matched.value.has(cards.value[i]!.letterId)

function flip(i: number) {
  if (busy.value || isUp(i)) return
  open.value = [...open.value, i]
  if (open.value.length < 2) return

  moves.value += 1
  const [a, b] = open.value.map(j => cards.value[j]!)
  if (a!.letterId === b!.letterId) {
    matched.value = new Set([...matched.value, a!.letterId])
    session.record(a!.letterId, true)
    lastMatch.value = a!.letterId
    open.value = []
    if (matched.value.size * 2 === cards.value.length) {
      // Hold the finished board for a moment so the last pair can be seen; a tap or any key skips ahead.
      allFound.value = true
      busy.value = true
      flipBack = setTimeout(showResult, 1500)
    }
    return
  }
  busy.value = true
  flipBack = setTimeout(() => {
    open.value = []
    busy.value = false
  }, 1100)
}

const letterOf = (c: MemoryCard) => letterById.get(c.letterId)!
const meaning = (id: string) => t(`content.letter.${id}.meaning`)

function labelFor(i: number): string {
  const c = cards.value[i]!
  if (!isUp(i)) return t('memory.faceDown', { n: i + 1 })
  const l = letterOf(c)
  if (c.face === 'glyph') return t('memory.glyphCard', { n: i + 1, char: l.char })
  return namesOnly.value ? t('memory.nameCard', { n: i + 1, name: l.nameRoman }) : t('memory.pictureCard', { n: i + 1, meaning: meaning(l.id) })
}

// Columns follow the screen's shape so the whole board fits without scrolling (wide: more columns; tall: fewer).
const board = ref<HTMLElement | null>(null)
const boardStyle = useFitGrid(board, () => cards.value.length, { gap: 8, below: 0 })
</script>

<template>
  <div class="game">
    <GameFrame v-model:phase="phase" game-key="memory" :summary="summary" :status="roundStatus" @start="start" @quit="stop">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="level" game-key="memory" />
      </template>

      <GameResult
        v-if="finished"
        :headline="t('memory.done', { moves: moves })"
        :is-best="finished.isBest"
        :level-label="freestyle ? t(`difficulty.${level}`) : undefined"
        :best-text="finished.best !== undefined ? t('memory.bestAt', { best: finished.best, level: t(`difficulty.${level}`) }) : undefined"
        :hide-again="mode !== 'freestyle'"
        @again="start"
      />
      <template v-else>
        <ul ref="board" class="board" :style="boardStyle" :aria-label="t('memory.instructions')">
          <li v-for="(c, i) in cards" :key="c.key">
            <button
              type="button"
              class="card"
              :class="{ 'card--up': isUp(i), 'card--matched': matched.has(c.letterId) }"
              :aria-label="labelFor(i)"
              :aria-pressed="isUp(i)"
              :aria-disabled="matched.has(c.letterId)"
              @click="allFound ? showResult() : flip(i)"
            >
              <template v-if="isUp(i)">
                <ThaiText v-if="c.face === 'glyph'" class="card__glyph" aria-hidden="true">{{ letterOf(c).char }}</ThaiText>
                <span v-else-if="namesOnly" class="card__picture card__picture--name" aria-hidden="true">
                  <span class="card__name">{{ letterOf(c).nameRoman }}</span>
                </span>
                <span v-else class="card__picture" aria-hidden="true">
                  <span class="card__emoji">{{ letterOf(c).image }}</span>
                  <span class="card__meaning">{{ meaning(c.letterId) }}</span>
                </span>
              </template>
              <span v-else class="card__back" aria-hidden="true">ก</span>
            </button>
          </li>
        </ul>
        <p class="visually-hidden" aria-live="polite">
          <template v-if="lastMatch">{{ t('memory.matched', { char: letterById.get(lastMatch)!.char, meaning: meaning(lastMatch) }) }}</template>
        </p>
      </template>
    </GameFrame>
  </div>
</template>

<style scoped lang="scss">

.board {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, var(--cell)));
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin: 0 auto;
  padding: 0;
  list-style: none;
}

.card {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  min-height: 44px;
  padding: $space-1;
  border: 2px solid var(--ink);
  border-radius: $radius-card;
  background: var(--ink);
  color: var(--surface);
  cursor: pointer;

  &--up {
    background: var(--surface);
    color: var(--ink);
  }

  &--matched {
    border-color: var(--good);
    border-width: 3px;
    cursor: default;
  }

  &__back {
    font-size: calc(var(--cell) * 0.3);
    opacity: 0.5;
  }

  &__glyph {
    font-size: calc(var(--cell) * 0.5);
    font-weight: 700;
    line-height: 1.2;
  }

  &__picture {
    display: grid;
    justify-items: center;
    line-height: 1.1;
  }

  &__emoji {
    font-size: calc(var(--cell) * 0.38);
  }

  &__name {
    font-family: $font-body;
    font-size: clamp(0.75rem, calc(var(--cell) * 0.16), 1rem);
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
  }

  &__meaning {
    font-size: clamp(0.625rem, calc(var(--cell) * 0.13), 0.8125rem);
    font-weight: 600;
    color: var(--muted);
  }
}
</style>
