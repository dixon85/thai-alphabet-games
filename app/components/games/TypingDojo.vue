<script setup lang="ts">
import { phraseId } from '#content/phrases'
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import { fingersFor } from '~/utils/fingers'
import { keyForChar, thaiCharFromEvent } from '~/utils/kedmanee'
import { clusters, displayChar } from '~/utils/thaiText'
import { accuracy, consonantResults, deleteBack, lessonText, newTypingState, pauseClock, resumeClock, typeableText, typeChar, typingLessons, typingPlan, wpm, type TypingPlan, type TypingState, type TypingText } from '~/utils/typing'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { InputMethod } from '~/utils/inputMethod'
import { letterById } from '#content/letters'
import { typingWeakest } from '#shared/utils/mastery'
import { drill } from '~/utils/drills'
import { keySound, SOUND_MODES, type SoundMode } from '~/utils/typingSound'

// Type drills and words on the Thai Kedmanee layout. A physical keyboard is mapped to Kedmanee, a Thai system layout
// also works, phones can use their own Thai keyboard, and the on-screen keyboard works by touch.
const props = withDefaults(defineProps<GameProps & {
  /** Exact text to type (lessons), marked keys / words / sentence for "Say each key or word". Overrides the lesson picker. */
  text?: TypingText
  lessonId?: string
  /** Letters (item ids) always said by their full name, never the sound only: a lesson's or set's own letters. */
  fullNames?: readonly string[]
}>(), { mode: 'freestyle', unitId: null, lessonId: 'home', text: undefined, fullNames: () => [] })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const settings = useSettingsStore()
const progress = useProgressStore()
const session = useGameSession('typing-dojo', props)
const tally = useInputTally()
const { keyName, source: keyNamesFrom } = useKeyLabels()

const freestyle = computed(() => props.mode === 'freestyle' && !props.text)
const WEAKEST = 'weakest'
const storedLesson = useGameOption('typing-dojo', 'lesson', props.lessonId, { remember: freestyle, allowed: [...typingLessons.map(l => l.id), WEAKEST] })
// "Practise my weakest" appears once there is enough typing to know the weak letters (about 50 typed).
const typedSoFar = computed(() => progress.data.attempts.filter(a => a.game === 'typing-dojo').length)
// From typing answers only: the letters whose keys are missed most often lately.
const weakChars = computed(() => typingWeakest(progress.data.attempts).map(id => letterById.get(id)?.char).filter((c): c is string => !!c).slice(0, 8))
const hasWeakest = computed(() => typedSoFar.value >= 50 && weakChars.value.length >= 3)
// Until a lesson is picked: Practise my weakest when it's available, otherwise the first lesson without a best.
const firstUnfinished = computed(() => typingLessons.find(l => !progress.hasBestFor('typing-dojo', `${l.id}/`))?.id ?? typingLessons[0]!.id)
const lesson = computed<string>({
  get: () => {
    if (freestyle.value && settings.settings.gameOptions['typing-dojo']?.lesson === undefined) return hasWeakest.value ? WEAKEST : firstUnfinished.value
    return storedLesson.value === WEAKEST && !hasWeakest.value ? firstUnfinished.value : storedLesson.value
  },
  set: (v) => { storedLesson.value = v },
})

// Difficulty is how much help you get. Freestyle uses the chosen level. Lessons and set practice set it per
// stretch of text (TypingPart.help): a lesson's support fades from Easy to Hard as it goes (Stage 5.3.2).
const levelPref = useGameOption<Level>('typing-dojo', 'level', 'easy', { remember: freestyle, allowed: LEVELS })
const level = computed<Level>(() => (props.mode === 'freestyle' ? levelPref.value : plan.value.help[state.value.pos] ?? plan.value.help.at(-1) ?? 'easy'))
/** The stage badge, when the text changes help part-way: "Guided", "Keyboard only", "On your own". */
const stage = computed(() => (props.mode !== 'freestyle' && new Set(plan.value.help).size > 1 ? t(`typingDojo.stage.${level.value}`) : null))
/** Tapping or typing: decides which help applies, and which bests a round counts towards. */
const onScreen = computed(() => tally.likely.value === 'screen')
const phase = ref<GamePhase>(props.mode === 'freestyle' && !props.text ? 'ready' : 'playing')
const frame = ref<{ start: () => void } | null>(null)
/** Typing the learner's own text instead of a lesson. Not remembered. */
const customActive = ref(false)
const lessonOptions = computed(() => [
  ...(hasWeakest.value ? [{ value: WEAKEST, label: t('typingDojo.lessons.weakest') }] : []),
  ...typingLessons.map(l => ({ value: l.id, label: t(`typingDojo.lessons.${l.id}`) })),
])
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
  mistakeHelp.value = false
}

// The lesson of the round being played, fixed when it starts. The start card's default ("the first lesson
// without a best") moves on as soon as this round sets a best, so the result, the best and Next round must
// not read it.
const roundLesson = ref<string>(lesson.value)

function newRound(lessonId: string = lesson.value) {
  if (props.text) return load(props.text)
  if (lessonId === WEAKEST && hasWeakest.value) {
    roundLesson.value = WEAKEST
    return load([{ text: drill(weakChars.value.join(''), { groups: 10 }), say: 'keys' }])
  }
  const chosen = typingLessons.find(l => l.id === lessonId) ?? typingLessons[0]!
  roundLesson.value = chosen.id
  load(lessonText(chosen))
}

// "Say each key": hear what comes next *before* typing it, which ties the sound to the key. Each new sound
// cuts off the last, so the voice never falls behind a fast typist. Freestyle remembers the choice (Auto,
// Full name, Sound only, Off; Off until chosen, as before 5.3.2, when it was a checkbox: on becomes Auto);
// lessons always use Auto.
const oldSay = settings.settings.gameOptions['typing-dojo']?.say
const soundPref = useGameOption<SoundMode>('typing-dojo', 'sound', oldSay === true ? 'auto' : 'off', { remember: () => props.mode === 'freestyle', allowed: SOUND_MODES })
const soundMode = computed<SoundMode>(() => (props.mode === 'freestyle' ? soundPref.value : 'auto'))
const sayLetters = computed(() => soundMode.value !== 'off')
const audio = useAudio()
const lessonName = computed(() => lessonOptions.value.find(o => o.value === roundLesson.value)?.label ?? '')
const summary = computed(() => [
  customActive.value ? t('typingDojo.customSummary') : lessonOptions.value.find(o => o.value === lesson.value)?.label,
  t(`difficulty.${level.value}`),
  sayLetters.value && t(`typingDojo.sound.${soundMode.value}`),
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
    sayNext(true)
  },
})
function restart() {
  pause.resume()
  playAgain()
}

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
  const typedAt = state.value.pos
  const { state: next, result } = typeChar(state.value, char, Date.now(), { mustFix: level.value === 'expert' })
  // Confirmation in on-your-own stretches: the name of the key just typed correctly.
  if ((result === 'correct' || result === 'done') && plan.value.sayAfter[typedAt] && sayLetters.value) {
    const said = plan.value.say[typedAt]
    // A space needs no confirming: it would be said every few keys.
    if (said?.kind === 'key' && said.item !== SPACE_ITEM) sayKey(said.item, true)
  }
  lastKeyAt = Date.now()
  state.value = next
  if (result === 'wrong' || result === 'blocked') {
    flashWrong.value = true
    setTimeout(() => (flashWrong.value = false), 250)
  }
  if (result === 'wrong') showMistakeHelp()
  if (result === 'done') finish()
}

function backspace(method: InputMethod) {
  if (finished.value || phase.value !== 'playing' || pause.paused.value) return
  tally.count(method)
  state.value = deleteBack(state.value).state
}

// --- Help, by difficulty -------------------------------------------------------------------------------
// Easy: the next key is lit and named, with the finger to use (on a physical keyboard).
// Medium: the same help, but only after a 2-second pause on one character.
// Hard: on a keyboard, no on-screen keyboard and the key's name only after a mistake; when tapping, the
//   right key flashes after a mistake.
// Expert: no help, and a mistake must be deleted with Backspace before going on.
const HESITATION_MS = 2000
const hesitated = ref(false)
let hesitationTimer: ReturnType<typeof setTimeout> | undefined
watch(() => [state.value.pos, state.value.text, phase.value] as const, () => {
  hesitated.value = false
  clearTimeout(hesitationTimer)
  if (level.value === 'medium' && phase.value === 'playing') hesitationTimer = setTimeout(() => (hesitated.value = true), HESITATION_MS)
})
/** Hard: help after a mistake, until the right key is pressed (when tapping, the lit key is a short flash). */
const mistakeHelp = ref(false)
const mistakeFlash = ref(false)
let flashTimer: ReturnType<typeof setTimeout> | undefined
function showMistakeHelp() {
  if (level.value !== 'hard') return
  mistakeHelp.value = true
  mistakeFlash.value = true
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (mistakeFlash.value = false), 1200)
}
watch(() => state.value.pos, () => {
  mistakeHelp.value = false
  mistakeFlash.value = false
})

/** Show the on-screen keyboard: always when tapping; on a keyboard, on Easy and Medium only. */
const showKeyboard = computed(() => onScreen.value || level.value === 'easy' || level.value === 'medium')
const lightKey = computed(() => {
  switch (level.value) {
    case 'easy': return true
    case 'medium': return hesitated.value
    case 'hard': return onScreen.value && mistakeFlash.value
    default: return false
  }
})
const showHint = computed(() => {
  switch (level.value) {
    case 'easy': return true
    case 'medium': return hesitated.value
    case 'hard': return mistakeHelp.value
    default: return false
  }
})
/** Which finger: Easy on a physical keyboard only (a thumb tapping a phone needs no finger guide). */
const fingerGuide = computed(() => level.value === 'easy' && !onScreen.value)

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

// Phone keyboards and input methods send text through `input` events instead of usable key codes.
// A web page can't choose the phone's keyboard language, so Latin letters mean the Thai keyboard isn't selected:
// they're ignored (not marked wrong) and the tip is shown again.
const deviceMode = ref(false)
const latinTyped = ref(false)
// The phone keyboard tip is shown in full the first time, then shrinks to a ? button.
const tipWasSeen = computed(() => settings.settings.seenTips.includes('device-keyboard'))
const tipOpen = ref(false)
const showTip = computed(() => latinTyped.value || tipOpen.value || (deviceMode.value && !tipWasSeen.value))
function onDeviceBlur() {
  if (deviceMode.value) settings.markTipSeen('device-keyboard')
  deviceMode.value = false
}
// The hidden input always holds one invisible character, so a phone's ⌫ has something to delete:
// an empty value means Backspace was pressed.
const KEEP = '\u200B'
function onHiddenInput(e: Event) {
  const el = e.target as HTMLInputElement
  if (el.value === '') backspace('screen')
  for (const char of el.value) {
    if (char === KEEP) continue
    if (/^[\u0E00-\u0E7F ]$/u.test(char)) {
      latinTyped.value = false
      input(char, 'screen')
    }
    else {
      latinTyped.value = true
    }
  }
  el.value = KEEP
}

function useDeviceKeyboard() {
  if (hiddenInput.value) hiddenInput.value.value = KEEP
  hiddenInput.value?.focus()
}

const parts = computed(() => clusters(state.value.text).map((c) => {
  const status = c.end <= state.value.pos ? 'done' : c.start <= state.value.pos ? 'current' : 'todo'
  // Part-way through a combined character (ก then ่): the typed part, so each keystroke shows at once.
  const typed = status === 'current' ? c.text.slice(0, state.value.pos - c.start) : ''
  return { ...c, status, typed, rest: c.text.slice(typed.length) }
}))

// Colouring the consonant apart from its mark needs the browser to keep them joined across two spans.
// Chrome and Firefox do; some browsers (older Safari) split them and draw the mark on a ◌. Checked once by
// measuring: if the split version is wider, a partly typed character is shown whole in a "partly typed" style.
const canSplitClusters = ref(false)
onMounted(() => {
  const probe = document.createElement('span')
  probe.lang = 'th'
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:40px'
  probe.className = 'thai'
  probe.innerHTML = '<span>ก่</span>'
  document.body.appendChild(probe)
  const whole = probe.getBoundingClientRect().width
  probe.innerHTML = '<span>ก</span><span style="color:red">่</span>'
  const split = probe.getBoundingClientRect().width
  probe.remove()
  canSplitClusters.value = whole > 0 && split <= whole + 1
})
const nextChar = computed(() => (finished.value ? null : state.value.text[state.value.pos] ?? null))
const nextFingers = computed(() => {
  const k = nextChar.value === null ? undefined : keyForChar(nextChar.value)
  return k ? fingersFor(k.code, k.shift) : []
})

// What to say comes with the text (TypingPart): key practice says each key's name as it comes up (ฟอ ฟัน,
// สะหระ อา, ไม้เอก); words and sentences say each word as it begins. Space and punctuation are silent.
function sayNext(again = false) {
  if (!sayLetters.value || phase.value !== 'playing' || finished.value || pause.paused.value) return
  const pos = state.value.pos
  let say = plan.value.say[pos] ?? null
  // After a pause, say the word being typed again, even part-way through it.
  if (!say && again) {
    for (let i = pos; i >= 0 && plan.value.text[i] !== ' '; i--) {
      const s = plan.value.say[i]
      if (s?.kind === 'word') {
        say = s
        break
      }
    }
  }
  if (!say) return
  if (say.kind === 'word') return void audio.play(phraseId(say.text), say.text)
  // On-your-own stretches say the name after the key, as confirmation, not before it.
  if (plan.value.sayAfter[pos]) return
  // Space only in Guided help (and Keyboard basics, which plays Easy); otherwise only after a pause on it.
  if (say.item === SPACE_ITEM && level.value !== 'easy' && !again) return
  sayKey(say.item)
}

// A pause on a space says its name (เว้นวรรค), wherever it isn't said straight away.
const SPACE_ITEM = 'key-space'
const SPACE_PAUSE_MS = 1500
let spaceTimer: ReturnType<typeof setTimeout> | undefined
watch(() => [state.value.pos, state.value.text, phase.value] as const, () => {
  clearTimeout(spaceTimer)
  const say = plan.value.say[state.value.pos]
  if (say?.kind !== 'key' || say.item !== SPACE_ITEM || level.value === 'easy') return
  spaceTimer = setTimeout(() => {
    if (phase.value === 'playing' && !finished.value && !pause.paused.value && sayLetters.value) sayKey(SPACE_ITEM, true)
  }, SPACE_PAUSE_MS)
})
onBeforeUnmount(() => clearTimeout(spaceTimer))

/** A key's name or sound (Auto: the sound only once the learner types faster than the name can be said). */
let lastKeyAt: number | null = null
function sayKey(item: string, afterTyping = false) {
  const since = lastKeyAt === null ? null : Date.now() - lastKeyAt
  const sound = keySound(item, soundMode.value, afterTyping ? null : since, props.fullNames.includes(item))
  if (sound) void audio.play(sound)
}
watch(() => [state.value.pos, state.value.text, phase.value] as const, () => sayNext())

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
const barStats = computed(() => {
  const speed = wpm(state.value, now.value)
  const acc = Math.round(accuracy(state.value) * 100)
  return [
    { text: `${speed} ${t('typingDojo.wpmShort')}`, label: `${speed} ${t('typingDojo.wpm')}` },
    { text: `${acc}%`, label: t('gameUi.accuracy', { percent: acc }) },
  ]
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
        :headline="t('typingDojo.done', { wpm: finished.outcome.score })"
        :detail="resultDetail"
        :is-best="finished.isBest"
        :level-label="bestLabel"
        :best-text="finished.best !== undefined ? t('typingDojo.bestAt', { best: finished.best, lesson: bestLabel }) : accuracy(state) < 0.9 && !customActive ? t('typingDojo.bestNeedsAccuracy') : undefined"
        :hide-again="mode !== 'freestyle'"
        :again-label="t('typingDojo.nextRound')"
        @again="playAgain"
      />
      <template v-else>
        <p v-if="stage" class="stage" aria-live="polite">{{ stage }}</p>
        <p class="target" :class="{ 'target--wrong': flashWrong }" lang="th" :aria-label="t('typingDojo.targetLabel', { text: state.text })">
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
          <template v-if="hint && 'fix' in hint">{{ t('typingDojo.fixMistake') }}</template>
          <I18nT v-else-if="hint" :keypath="hint.char ? 'typingDojo.hint' : 'typingDojo.hintSpace'" scope="global">
            <template #char><span lang="th">{{ hint.char }}</span></template>
            <template #key><kbd class="hint__key">{{ hint.key }}</kbd></template>
          </I18nT>
        </p>
        <FingerHands v-if="fingerGuide" :fingers="nextFingers" />
        <p class="device">
          <button type="button" class="btn" @click="useDeviceKeyboard">{{ t('typingDojo.deviceKeyboard') }}</button>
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
      :fingers="fingerGuide"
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
