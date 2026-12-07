<script setup lang="ts">
import { lessonContextKey } from '~/utils/lessonContext'
import { gameFrameKey, scrollBehavior, type GamePhase } from '~/utils/gameFrame'
import type { PauseReason } from '~/composables/useGamePause'

// The stage every game shares. In freestyle it opens on a ready card (what to do, current options, Start);
// the board then appears in the same place, under a slim game bar (name, progress, Pause, Quit).
// Lessons and practice skip straight to playing.
const props = defineProps<{
  /** Catalogue key, e.g. 'soundQuiz'. */
  gameKey: string
  /** Current options in a few words, e.g. "Medium". */
  summary?: string
  /** What the summary is: "Difficulty:" by default, "Lesson:" for Typing Dojo. */
  summaryLabel?: string
  /** Progress shown in the game bar, e.g. "3 of 10". */
  status?: string
  /** Scores shown in the game bar: `text` is what's seen ("✓ 2", "24 wpm"), `label` what's read out ("2 right"). */
  stats?: { text: string, label: string }[]
  /** Show a Pause button in the game bar (the timed games: Typing Dojo, Letter Rain, Class Sort's timed levels). */
  pausable?: boolean
  /** Paused: the board is hidden under the pause menu (Resume, Restart, Quit). */
  paused?: boolean
  pauseReason?: PauseReason | null
  /** Ask before quitting, when quitting would throw away a lot of work (a long custom text). */
  confirmQuit?: boolean
}>()
const emit = defineEmits<{ start: [], quit: [], pause: [], restart: [] }>()
const phase = defineModel<GamePhase>('phase', { required: true })
// Quit goes back to the ready card, so it's offered where there is one (freestyle).
// Stage 4 adds "Leave lesson" for lessons.
const canQuit = phase.value === 'ready'
// Inside a lesson: the bar shows the lesson step, and × leaves the lesson.
const lesson = inject(lessonContextKey, null)
const playing = usePlaying()
const confirming = ref(false)
const keepGoing = ref<HTMLButtonElement | null>(null)

watch(phase, p => (playing.value = p === 'playing'), { immediate: true })
onBeforeUnmount(() => (playing.value = false))

const slots = useSlots()
const { t } = useI18n()
const stage = ref<HTMLElement | null>(null)
const optionsOpen = ref(false)
const optionsId = useId()

function start() {
  phase.value = 'playing'
  optionsOpen.value = false
  emit('start')
  void nextTick(toBoard)
}

// Line the game up with the top of the screen. The header and introduction are hidden by now, so nothing
// sits above it. Also used by Play again.
function toBoard() {
  const el = stage.value
  if (!el) return
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 8), behavior: scrollBehavior() })
  if (!el.contains(document.activeElement) || document.activeElement === document.body) el.focus({ preventScroll: true })
}

function requestQuit() {
  if (props.confirmQuit) {
    confirming.value = true
    void nextTick(() => keepGoing.value?.focus())
  }
  else {
    quit()
  }
}

function quit() {
  confirming.value = false
  emit('quit')
  phase.value = 'ready'
  void nextTick(() => {
    stage.value?.querySelector<HTMLElement>('.frame__start')?.focus({ preventScroll: true })
    stage.value?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  })
}

function changeOptions() {
  phase.value = 'ready'
  optionsOpen.value = true
  void nextTick(() => {
    const first = stage.value?.querySelector<HTMLElement>(`#${CSS.escape(optionsId)} input, #${CSS.escape(optionsId)} button`)
    first?.focus()
  })
}

provide(gameFrameKey, { changeOptions, hasOptions: () => !!slots.options, toBoard })
useEnterKey(start, () => phase.value === 'ready')
defineExpose({ start, changeOptions, quit, toBoard })
</script>

<template>
  <section ref="stage" class="game__stage frame" :class="{ 'game__stage--paused': paused && phase === 'playing' }" tabindex="-1" :aria-label="t(`games.${gameKey}.name`)">
    <div v-if="phase === 'ready'" class="frame__ready">
      <p class="frame__how">{{ t(`games.${gameKey}.howTo`) }}</p>
      <!-- Extra start-screen material for a game (Class Sort's memory sentences). -->
      <slot name="intro" />

      <div v-if="$slots.options" class="frame__options">
        <p class="frame__summary">
          <span><strong>{{ summaryLabel ?? t('gameUi.difficultyLabel') }}</strong> {{ summary }}</span>
          <button type="button" class="btn btn--small" :aria-expanded="optionsOpen" :aria-controls="optionsId" @click="optionsOpen = !optionsOpen">
            {{ optionsOpen ? t('gameUi.optionsDone') : t('gameUi.optionsChange') }}
          </button>
        </p>
        <div v-show="optionsOpen" :id="optionsId" class="game__options" role="group" :aria-label="t('gameUi.options')">
          <slot name="options" />
        </div>
      </div>

      <button type="button" class="btn btn--primary frame__start" @click="start">
        <span aria-hidden="true">▶</span> {{ t('gameUi.start') }}
      </button>
      <p class="frame__hint">{{ t('gameUi.enterToStart') }}</p>
    </div>
    <template v-else>
      <!-- In a lesson the lesson's step stands in for the game name, and its "3/7" for the game's own "2 of 5"
           (the board's progress bar still shows that), so the bar stays one line and never holds two fractions.
           Otherwise the page's h1 names the game for screen readers, and the bar's copy is visual only. -->
      <GameBar
        :title="lesson ? lesson.step.value : t(`games.${gameKey}.name`)"
        :title-hidden="!lesson"
        :progress="lesson ? lesson.progress.value : status ? { short: status } : undefined"
        :stats="stats"
        :busy="(stats?.length ?? 0) >= 3"
        :wrap="confirming"
      >
        <template v-if="!confirming">
          <button
            v-if="pausable"
            type="button"
            class="icon-btn"
            :aria-pressed="paused"
            :aria-label="paused ? t('gameUi.resume') : t('gameUi.pause')"
            :title="paused ? t('gameUi.resume') : t('gameUi.pause')"
            @click="emit('pause')"
          >
            <svg v-if="paused" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg>
          </button>
          <button v-if="lesson" type="button" class="icon-btn" :aria-label="lesson.leaveLabel.value" :title="lesson.leaveLabel.value" @click="lesson.leave()">
            <CloseIcon />
          </button>
          <button v-else-if="canQuit" type="button" class="icon-btn" :aria-label="t('gameUi.quit')" :title="t('gameUi.quit')" @click="requestQuit">
            <CloseIcon />
          </button>
        </template>
        <span v-else class="frame__confirm" role="group" :aria-label="t('gameUi.quitConfirm')">
          <span>{{ t('gameUi.quitConfirm') }}</span>
          <button type="button" class="btn btn--small" @click="quit">{{ t('gameUi.quitYes') }}</button>
          <button ref="keepGoing" type="button" class="btn btn--small btn--primary" @click="confirming = false">{{ t('gameUi.quitNo') }}</button>
        </span>
      </GameBar>
      <slot />
      <PauseMenu v-if="paused" :reason="pauseReason ?? null" :can-quit="canQuit && !lesson" @resume="emit('pause')" @restart="emit('restart')" @quit="quit" />
    </template>
  </section>
</template>

<style scoped lang="scss">
.frame {
  &:focus {
    outline: none;
  }

  &:focus-visible {
    @include focus-ring;
  }

  &__ready {
    display: grid;
    justify-items: center;
    gap: $space-4;
    padding: $space-4 0;
    text-align: center;

    > * {
      min-width: 0;
      max-width: 100%;
    }
  }

  &__confirm {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-1;
    margin-inline-start: auto;
  }

  &__how {
    max-width: 34rem;
    margin: 0;
    font-size: $text-lg;
  }

  &__options {
    display: grid;
    gap: $space-3;
    width: 100%;
    max-width: 40rem;
  }

  &__summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: $space-2 $space-3;
    margin: 0;
    color: var(--muted);
  }

  .game__options {
    justify-items: start;
    text-align: start;
  }

  &__start {
    min-width: 12rem;
    min-height: 56px;
    font-size: $text-lg;
  }

  &__hint {
    margin: 0;
    color: var(--muted);
    font-size: $text-sm;

    @media (pointer: coarse) {
      display: none;
    }
  }
}
</style>
