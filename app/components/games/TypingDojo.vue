<script setup lang="ts">
import { phraseId } from '#content/phrases'
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import { fingersFor } from '~/utils/fingers'
import { keyForChar, thaiCharFromEvent } from '~/utils/kedmanee'
import { canSplitClusters as measureClusterSplit, displayChar, typedClusters } from '~/utils/thaiText'
import { accuracy, consonantResults, deleteBack, newTypingState, pauseClock, resumeClock, typeableText, typeChar, typingPlan, wpm, type TypingPlan, type TypingState, type TypingText } from '~/utils/typing'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { InputMethod } from '~/utils/inputMethod'
import { SOUND_MODES, type SoundMode } from '~/utils/typingSound'

// Type drills and words on the Thai Kedmanee layout. A physical keyboard is mapped to Kedmanee, a Thai system layout
// also works, phones can use their own Thai keyboard, and the on-screen keyboard works by touch.
const props = withDefaults(defineProps<GameProps & {
  /** Exact text to type (lessons), marked keys / words / sentence for "Say each key or word". Overrides the lesson picker. */
  text?: TypingText
  lessonId?: string
  /** Letters (item ids) always said by their full name, never the sound only: a lesson's or set's own letters. */
  fullNames?: readonly string[]
  /** A lesson's own characters: missed twice on your own, they get Guided help again (useTypingHelp). */
  focusChars?: readonly string[]
}>(), { mode: 'freestyle', unitId: null, lessonId: 'home', text: undefined, fullNames: () => [], focusChars: () => [] })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const settings = useSettingsStore()
const session = useGameSession('typing-dojo', props)
const tally = useInputTally()
const { keyName, source: keyNamesFrom } = useKeyLabels()

const freestyle = computed(() => props.mode === 'freestyle' && !props.text)
const { lesson, options: lessonOptions, textFor } = useTypingLessonChoice(freestyle, props.lessonId)

// Difficulty is how much help you get. Freestyle uses the chosen level. Lessons and set practice set it per
// stretch of text (TypingPart.help): a lesson's support fades from Easy to Hard as it goes (Stage 5.3.2).
const levelPref = useGameOption<Level>('typing-dojo', 'level', 'easy', { remember: freestyle, allowed: LEVELS })
const baseLevel = computed<Level>(() => (props.mode === 'freestyle' ? levelPref.value : plan.value.help[state.value.pos] ?? plan.value.help.at(-1) ?? 'easy'))
/** The stage badge, when the text changes help part-way: "Guided", "Keyboard only", "On your own". */
// Also when the help differs from the stretch's own (Guided help back after two misses: useTypingHelp).
const stage = computed(() => (props.mode !== 'freestyle' && (new Set(plan.value.help).size > 1 || level.value !== baseLevel.value) ? t(`typingDojo.stage.${level.value}`) : null))
/** Tapping or typing: decides which help applies, and which bests a round counts towards. */
const onScreen = computed(() => tally.likely.value === 'screen')
const phase = ref<GamePhase>(props.mode === 'freestyle' && !props.text ? 'ready' : 'playing')
const frame = ref<{ start: () => void } | null>(null)
/** Typing the learner's own text instead of a lesson. Not remembered. */
const customActive = ref(false)
const inputWord = computed(() => t(`inputMethod.${tally.method.value}`))
const customText = ref('')
const customError = ref(false)

const state = ref<TypingState>(newTypingState(''))
/** The round's text and what to say before each position. */
const plan = ref<TypingPlan>(typingPlan(''))
const now = ref(Date.now())
const flashWrong = ref(false)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
const hiddenInput = ref<HTMLInputElement | null>(null)
let tick: ReturnType<typeof setInterval> | undefined

function load(source: TypingText) {
  session.reset()
  tally.reset()
  plan.value = typingPlan(source)
  state.value = newTypingState(plan.value.text)
  finished.value = null
  help.reset()
}

// The lesson of the round being played, fixed when it starts. The start card's default ("the first lesson
// without a best") moves on as soon as this round sets a best, so the result, the best and Next round must
// not read it.
const roundLesson = ref<string>(lesson.value)

function newRound(lessonId: string = lesson.value) {
  if (props.text) return load(props.text)
  const round = textFor(lessonId)
  roundLesson.value = round.id
  load(round.text)
}

// "Say each key": freestyle remembers the choice (Auto, Full name, Sound only, Off; Off until chosen, as before
// 5.3.2, when it was a checkbox: on becomes Auto); lessons always use Auto. Saying it: useTypingVoice.
const oldSay = settings.settings.gameOptions['typing-dojo']?.say
const soundPref = useGameOption<SoundMode>('typing-dojo', 'sound', oldSay === true ? 'auto' : 'off', { remember: () => props.mode === 'freestyle', allowed: SOUND_MODES })
const soundMode = computed<SoundMode>(() => (props.mode === 'freestyle' ? soundPref.value : 'auto'))
const lessonName = computed(() => lessonOptions.value.find(o => o.value === roundLesson.value)?.label ?? '')
const summary = computed(() => [
  customActive.value ? t('typingDojo.customSummary') : lessonOptions.value.find(o => o.value === lesson.value)?.label,
  t(`difficulty.${level.value}`),
  soundMode.value !== 'off' && t(`typingDojo.sound.${soundMode.value}`),
].filter(Boolean).join(' · '))
/** The learner's own text: words found by the browser's Thai word splitter, said as each begins. */
const ownText = (): TypingText => [{ text: typeableText(customText.value), say: 'sentence' }]

// "Type this text" starts the game straight away with the learner's own text.
function useCustom() {
  const text = typeableText(customText.value)
  customError.value = text.trim().length === 0
  if (customError.value) return
  customActive.value = true
  frame.value?.start()
}

function stopRound() {
  state.value = newTypingState('')
}

/** From the start card: the lesson chosen there. */
function startRound() {
  if (customActive.value) load(ownText())
  else newRound()
}

/** Next round from the result (and Restart from the pause menu): the same lesson again. */
function playAgain() {
  if (customActive.value) load(ownText())
  else newRound(roundLesson.value)
}

// --- Pause ------------------------------------------------------------------------------------------------
// Esc, the bar's Pause, a hidden tab, or 2 minutes without typing. Paused time never counts towards speed;
// after the 2-minute pause even the gap before it doesn't (the clock goes back to the last key press).
const pause = useGamePause({
  active: () => phase.value === 'playing' && !finished.value && state.value.text.length > 0,
  onPause: (why) => {
    state.value = pauseClock(state.value, Date.now(), { rewind: why === 'idle' })
  },
  onResume: () => {
    state.value = resumeClock(state.value, Date.now())
    voice.sayNext(true)
  },
})
function restart() {
  pause.resume()
  playAgain()
}

// Every key is typed here while a round runs, so shortcuts (R, 1–4, ?) wait.
useTypingKeys(() => phase.value === 'playing' && !finished.value && !pause.paused.value)

onMounted(() => {
  if (phase.value === 'playing') newRound()
  tick = setInterval(() => (now.value = Date.now()), 500)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  clearInterval(tick)
  window.removeEventListener('keydown', onKeydown)
})
watch(lesson, () => (customActive.value = false))
watch(() => props.text, () => newRound())

function input(char: string, method: InputMethod) {
  if (finished.value || phase.value !== 'playing' || pause.paused.value) return
  tally.count(method)
  const { state: next, result } = typeChar(state.value, char, Date.now(), { mustFix: level.value === 'expert' })
  voice.keyPressed()
  state.value = next
  if (result === 'wrong' || result === 'blocked') {
    flashWrong.value = true
    setTimeout(() => (flashWrong.value = false), 250)
  }
  if (result === 'wrong') help.onWrong()
  if (result === 'done') finish()
}

function backspace(method: InputMethod) {
  if (finished.value || phase.value !== 'playing' || pause.paused.value) return
  tally.count(method)
  state.value = deleteBack(state.value).state
}

// --- Help --------------------------------------------------------------------------------------------------
// What help the next key gets, and in lessons the rule that a key is never shown without its finger:
// composables/useTypingHelp.ts.
const help = useTypingHelp({ baseLevel, guided: props.mode !== 'freestyle', onScreen, state, phase, focusChars: () => props.focusChars })
const { level, showKeyboard, lightKey, showHint, fingerColours, hands, homeNote } = help

const voice = useTypingVoice({
  plan, state, phase, level, soundMode,
  stopped: () => !!finished.value || pause.paused.value,
  fullNames: () => props.fullNames,
})

function finish() {
  for (const r of consonantResults(state.value)) session.record(r.letterId, r.correct)
  // Bests are kept per lesson, and only count at 90% accuracy or better, so mashing keys can't set one.
  // Your own text keeps no best.
  // Kept per lesson, difficulty and input (typing and tapping speeds aren't comparable).
  const noBest = customActive.value || !!props.text
  finished.value = session.finish(wpm(state.value, Date.now()), {
    level: noBest ? undefined : `${roundLesson.value}/${level.value}`,
    eligible: accuracy(state.value) >= 0.9,
    input: tally.method.value,
  })
  emit('complete', finished.value.outcome)
}

function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  // Typing into other fields (like the custom text box) is left alone.
  if (target && target !== hiddenInput.value && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  // Enter on the ready card and on the result is handled by GameFrame and GameResult; Esc by useGamePause.
  if (finished.value || phase.value !== 'playing' || pause.paused.value || e.key === 'Escape') return
  // A phone's own keyboard types into the hidden input: that's tapping, not a physical keyboard.
  const method: InputMethod = target === hiddenInput.value ? 'screen' : 'keys'
  if (e.key === 'Backspace') {
    e.preventDefault()
    backspace(method)
    return
  }
  const char = thaiCharFromEvent(e)
  if (char === null) return
  // Keep Space from scrolling and keys from reaching the hidden input.
  e.preventDefault()
  input(char, method)
}

// A phone's own Thai keyboard types into the hidden input: useDeviceKeyboard.
const { active: deviceMode, latinTyped, tipWasSeen, tipOpen, showTip, open: openDeviceKeyboard, onBlur: onDeviceBlur, onInput: onHiddenInput } = useDeviceKeyboard({
  input: hiddenInput,
  type: char => input(char, 'screen'),
  backspace: () => backspace('screen'),
})

const parts = computed(() => typedClusters(state.value.text, state.value.pos))
// A partly typed character is coloured in two parts where the browser can (utils/thaiText.ts), else shown
// whole in a "partly typed" style.
const canSplitClusters = ref(false)
onMounted(() => (canSplitClusters.value = measureClusterSplit()))
const nextChar = computed(() => (finished.value ? null : state.value.text[state.value.pos] ?? null))
const nextFingers = computed(() => {
  const k = nextChar.value === null ? undefined : keyForChar(nextChar.value)
  return k ? fingersFor(k.code, k.shift) : []
})

/** The sentence being typed, for "Hear the whole sentence". */
const sentence = computed(() => {
  const pos = state.value.pos
  return plan.value.sentences.find(x => pos >= x.start && pos < x.end) ?? null
})

// The help line: fix a mistake, press Space, or "Next: ก, press [D]" (the key in a box, so punctuation
// keys like ' are easy to see).
const hint = computed<null | { fix: true } | { char: string, key: string }>(() => {
  const c = nextChar.value
  if (c === null) return null
  if (state.value.pending !== null) return { fix: true }
  if (!showHint.value) return null
  if (c === ' ') return { char: '', key: t('keyboard.space') }
  return { char: displayChar(c), key: keyName(c) }
})
// "Your best in Home row, Hard (keyboard)"
const bestLabel = computed(() => t('typingDojo.bestLabel', { lesson: lessonName.value, level: t(`difficulty.${level.value}`), input: inputWord.value }))
const levelDescriptions = computed(() => `games.typingDojo.levels.${onScreen.value ? 'screen' : 'keys'}`)

// Speed and accuracy live in the game bar; progress shows in the text itself.
// Lessons and set practice show accuracy only: speed would reward racing, and racing builds the habit of
// reaching with any finger (Stage 5.3.4). Freestyle shows both.
const barStats = computed(() => {
  const speed = wpm(state.value, now.value)
  const acc = Math.round(accuracy(state.value) * 100)
  const accStat = { text: `${acc}%`, label: t('gameUi.accuracy', { percent: acc }) }
  return props.mode === 'freestyle' ? [{ text: `${speed} ${t('typingDojo.wpmShort')}`, label: `${speed} ${t('typingDojo.wpm')}` }, accStat] : [accStat]
})

const NBSP = '\u00A0'
const resultDetail = computed(() => t('gameUi.accuracy', { percent: Math.round(accuracy(state.value) * 100) }))
</script>

<template>
  <div class="game">
    <GameFrame
      ref="frame"
      v-model:phase="phase"
      game-key="typingDojo"
      :summary="summary"
      :stats="barStats"
      :summary-label="t('gameUi.optionsLabel')"
      :confirm-quit="customActive && customText.length > 40"
      :pausable="phase === 'playing' && !finished"
      :paused="pause.paused.value"
      :pause-reason="pause.reason.value"
      @start="startRound"
      @quit="stopRound"
      @pause="pause.toggle"
      @restart="restart"
    >
      <template v-if="mode === 'freestyle' && !text" #options>
        <div class="lesson">
          <label for="td-lesson" class="lesson__label">{{ t('typingDojo.lessonLabel') }}</label>
          <select id="td-lesson" v-model="lesson" class="select">
            <option v-for="o in lessonOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </div>
        <LevelPicker v-model="levelPref" game-key="typingDojo" :desc-path="levelDescriptions" />
        <p v-if="keyNamesFrom === 'default' && !onScreen" class="key-names">
          {{ t('typingDojo.keyNamesUs') }} <NuxtLink :to="localePath('/settings')">{{ t('typingDojo.keyNamesChange') }}</NuxtLink>
        </p>
        <div class="lesson">
          <label for="td-sound" class="lesson__label">{{ t('typingDojo.soundLabel') }}</label>
          <select id="td-sound" v-model="soundPref" class="select" aria-describedby="td-sound-hint">
            <option v-for="m in SOUND_MODES" :key="m" :value="m">{{ t(`typingDojo.sound.${m}`) }}</option>
          </select>
          <p id="td-sound-hint" class="lesson__hint">{{ t(`typingDojo.soundHint.${soundPref}`) }}</p>
        </div>
        <form class="custom" @submit.prevent="useCustom">
          <label for="custom-text">{{ t('typingDojo.customLabel') }}</label>
          <div class="custom__row">
            <input id="custom-text" v-model="customText" type="text" lang="th" class="custom__input" :aria-describedby="customError ? 'custom-error' : undefined" :aria-invalid="customError">
            <button type="submit" class="btn">{{ t('typingDojo.customGo') }}</button>
          </div>
          <p v-if="customError" id="custom-error" class="custom__error" role="alert">{{ t('typingDojo.customError') }}</p>
        </form>
      </template>

      <GameResult
        v-if="finished"
        :attempts="finished.outcome.attempts"
        :headline="mode === 'freestyle' ? t('typingDojo.done', { wpm: finished.outcome.score }) : t('gameUi.accuracy', { percent: Math.round(accuracy(state) * 100) })"
        :detail="mode === 'freestyle' ? resultDetail : undefined"
        :is-best="finished.isBest"
        :level-label="bestLabel"
        :best-text="finished.best !== undefined ? t('typingDojo.bestAt', { best: finished.best, lesson: bestLabel }) : accuracy(state) < 0.9 && !customActive ? t('typingDojo.bestNeedsAccuracy') : undefined"
        :hide-again="mode !== 'freestyle'"
        :again-label="t('typingDojo.nextRound')"
        @again="playAgain"
      />
      <template v-else>
        <p v-if="stage" class="stage" aria-live="polite">{{ stage }}</p>
        <!-- A paragraph can't be named with aria-label, so the words for screen readers are hidden text in it. -->
        <p class="target" :class="{ 'target--wrong': flashWrong }" lang="th">
          <span class="visually-hidden target__said"><span lang="en">{{ t('typingDojo.targetIntro') }}</span> {{ state.text }}</span>
          <span
            v-for="p in parts"
            :key="p.start"
            class="target__part"
            :class="[`target__part--${p.status}`, { 'target__part--space': p.text === ' ', 'target__part--partial': p.typed && !canSplitClusters }]"
            aria-hidden="true"
          ><span v-if="p.status === 'current' && state.pending !== null" class="target__pending">{{ displayChar(state.pending) }}</span><template v-if="p.typed && canSplitClusters"><span class="target__typed">{{ p.typed }}</span>{{ p.rest }}</template><template v-else>{{ p.text === ' ' ? NBSP : p.text }}</template></span>
        </p>
        <PlayButton v-if="sentence" :key="sentence.start" class="sentence-play" :item-id="phraseId(sentence.text)" :text="sentence.text" :label="t('typingDojo.hearSentence')" />
        <p class="hint" aria-live="polite">
          <template v-if="hint && 'fix' in hint">{{ onScreen ? t('typingDojo.fixMistakeTouch') : t('typingDojo.fixMistake') }}</template>
          <!-- On a touch screen the key's name (S) means nothing: just the letter (Stage 6.4). -->
          <template v-else-if="hint && onScreen">{{ hint.char ? '' : t('typingDojo.hintSpaceTouch') }}<I18nT v-if="hint.char" keypath="typingDojo.hintTouch" scope="global"><template #char><span lang="th">{{ hint.char }}</span></template></I18nT></template>
          <I18nT v-else-if="hint" :keypath="hint.char ? 'typingDojo.hint' : 'typingDojo.hintSpace'" scope="global">
            <template #char><span lang="th">{{ hint.char }}</span></template>
            <template #key><kbd class="hint__key">{{ hint.key }}</kbd></template>
          </I18nT>
        </p>
        <p v-if="homeNote" class="home-note">{{ t('typingDojo.homeNote') }}</p>
        <FingerHands v-if="hands" :fingers="hands === 'finger' ? nextFingers : []" legend />
        <p class="device">
          <button type="button" class="btn" @click="openDeviceKeyboard">{{ t('typingDojo.deviceKeyboard') }}</button>
          <input ref="hiddenInput" class="device__input" type="text" lang="th" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" :aria-label="t('typingDojo.deviceInputLabel')" aria-describedby="device-tip" @input="onHiddenInput" @focus="deviceMode = true" @blur="onDeviceBlur">
          <button
            v-if="tipWasSeen && !latinTyped"
            type="button"
            class="btn btn--small device__help"
            :aria-expanded="tipOpen"
            aria-controls="device-tip"
            @click="tipOpen = !tipOpen"
          >
            <span aria-hidden="true">?</span><span class="visually-hidden">{{ t('typingDojo.deviceTipToggle') }}</span>
          </button>
        </p>
        <p v-show="showTip" id="device-tip" class="device__tip" :class="{ 'device__tip--warn': latinTyped }" role="status">
          {{ latinTyped ? t('typingDojo.latinTyped') : t('typingDojo.deviceTip') }}
        </p>
      </template>
    </GameFrame>

    <!-- Hidden while paused: its keys would do nothing (v-show keeps its state for Resume). -->
    <KeyboardKedmanee
      v-if="!finished && phase === 'playing' && showKeyboard"
      v-show="!pause.paused.value"
      dock
      :next="lightKey ? nextChar : null"
      :fingers="fingerColours"
      :backspace="level === 'expert'"
      @press="input($event, 'screen')"
      @backspace="backspace('screen')"
    />
  </div>
</template>

<style scoped lang="scss">
.custom {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: $space-2;

  label {
    font-weight: 600;
  }

  &__row {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }

  &__input {
    flex: 1;
    min-width: 0;
    width: 100%;
    flex-basis: 12rem;
    min-height: 44px;
    padding: $space-2 $space-3;
    border: 2px solid var(--line);
    border-radius: $radius-control;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: $text-lg;
  }

  &__error {
    margin: 0;
    color: var(--bad);
    font-weight: 600;
  }
}

.target {
  max-width: none;
  margin: 0;
  font-size: clamp(1.6rem, 5vw, 2.4rem);
  line-height: 1.9;
  word-break: break-word;
  text-align: left;

  &__part {
    border-radius: 4px;
    padding: 0 1px;

    &--done { color: var(--good); }
    &--todo { color: var(--muted); }

    &--current {
      background: var(--bg);
      color: var(--ink);
      box-shadow: inset 0 -4px 0 var(--accent);
    }

    &--space {
      display: inline-block;
      min-width: 0.6em;
    }

    // Fallback where a character can't be coloured in parts: typed colour, cursor still under it.
    &--partial {
      color: var(--good);
    }
  }

  &__typed {
    color: var(--good);
  }

  &--wrong .target__part--current {
    box-shadow: inset 0 -4px 0 var(--bad);
    outline: 2px dashed var(--bad);
  }
}

.hint {
  margin: 0;
  font-weight: 600;
  // Kept even when empty, so the text doesn't jump as help comes and goes.
  min-height: 1.5em;
}

.hint__key {
  display: inline-block;
  min-width: 1.75em;
  padding: 0 $space-2;
  border: 1px solid var(--line);
  border-bottom-width: 3px;
  border-radius: 6px;
  background: var(--surface);
  font-family: $font-display;
  // No taller than the text around it, so the hint line keeps its height.
  line-height: 1.2;
  text-align: center;
}

// Expert: the wrong character, struck through in red, until it's deleted.
.target__pending {
  color: var(--bad);
  text-decoration: line-through 3px;
  margin-inline-end: 2px;
}

.lesson {
  display: grid;
  gap: $space-2;
  justify-items: start;

  &__label {
    font-weight: 600;
  }

  &__hint {
    margin: 0;
    color: var(--muted);
    font-size: $text-sm;
  }
}

// Lessons: how much help this stretch gets, so a keyboard that disappears doesn't look like a fault.
.home-note {
  margin: 0;
  color: var(--muted);
  font-size: $text-sm;
}

.stage {
  justify-self: start;
  margin: 0;
  padding: 0 $space-3;
  border: 2px solid var(--accent);
  border-radius: $radius-pill;
  font-size: $text-sm;
  font-weight: 700;
}

.key-names {
  margin: 0;
  color: var(--muted);
  font-size: $text-sm;
}

.device {
  position: relative;

  // A physical keyboard already works (mapped to Kedmanee), so this is for touch screens only.
  @media not (any-pointer: coarse) {
    display: none !important;
  }

  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: $space-2;
  margin: 0;

  // Kept inside the button's box so it never widens the page.
  &__tip {
    max-width: 36rem;
    margin: 0;
    color: var(--muted);

    &--warn {
      color: var(--bad);
      font-weight: 600;
    }
  }

  &__input {
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
}
</style>
