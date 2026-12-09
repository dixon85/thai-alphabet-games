<script setup lang="ts">
import { phraseId } from '#content/phrases'
import type { GamePhase } from '~/utils/gameFrame'
import { LEVELS, type Level } from '~/utils/difficulty'
import type { ConsonantClass, Tone, ToneMark } from '#shared/types/content'
import { letterById } from '#content/letters'
import { marksForLevel, syllables, type Syllable } from '#content/syllables'
import { effectiveClass, isLive, toneMarkChar } from '#shared/utils/tone'
import { shuffle } from '~/utils/random'
import type { GameOutcome, GameProps } from '~/composables/useGameSession'
import type { QuizOption } from '~/components/common/QuizOptions.vue'

// Work out a syllable's tone in four steps: class → live or dead → tone mark → tone.
// A wrong step stops the syllable and shows the rule. Reveal mode walks through the steps without asking.
const props = withDefaults(defineProps<GameProps & {
  /** Tone rules taught so far: 1 unmarked, 2 adds ่ ้, 3 complete. */
  level?: 1 | 2 | 3
}>(), { mode: 'freestyle', count: 8, unitId: null, level: 3 })
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()

type Step = 'class' | 'state' | 'mark' | 'tone'
const STEPS: readonly Step[] = ['class', 'state', 'mark', 'tone']
const TONES: readonly Tone[] = ['mid', 'low', 'falling', 'high', 'rising']

const { t } = useI18n()
const showRoman = useRomanisation()
const session = useGameSession('tone-calculator', props)

// Freestyle plays at a difficulty level (remembered): Easy has no tone marks, Medium adds mai ek and
// mai tho, Hard is every rule, Expert asks only for the tone and then shows the working.
// "Show me the steps" is a separate learning aid, not a difficulty. Lessons pass their own rule level.
const freestyle = props.mode === 'freestyle'
const remember = () => freestyle
const difficulty = useGameOption<Level>('tone-calculator', 'level', 'medium', { remember, allowed: LEVELS })
const RULES: Record<Level, 1 | 2 | 3> = { easy: 1, medium: 2, hard: 3, expert: 3 }
const level = computed<1 | 2 | 3>(() => (freestyle ? RULES[difficulty.value] : props.level))
const direct = computed(() => freestyle && difficulty.value === 'expert')
const reveal = useGameOption('tone-calculator', 'reveal', false, { remember })
const phase = ref<GamePhase>(freestyle ? 'ready' : 'playing')
const barStats = computed(() => [{ text: `✓ ${session.correct.value}`, label: t('gameUi.rightSoFar', { n: session.correct.value }) }])
const summary = computed(() => [t(`difficulty.${difficulty.value}`), reveal.value && t('toneCalculator.reveal')].filter(Boolean).join(' · '))

const pool = computed<Syllable[]>(() => {
  const all = props.pool ? syllables.filter(s => props.pool!.includes(s.id)) : syllables
  return all.filter(s => s.level <= level.value)
})

const queue = ref<Syllable[]>([])
const index = ref(0)
const stepIndex = ref(0)
const answers = ref<Partial<Record<Step, string>>>({})
const failedAt = ref<Step | null>(null)
const done = ref(false)
const finished = ref<null | ReturnType<typeof session.finish>>(null)
const roundStatus = computed(() => (finished.value || !queue.value.length ? undefined : t('gameUi.progress', { n: Math.min(index.value + 1, queue.value.length), total: queue.value.length })))

function start() {
  session.reset()
  const source = shuffle(pool.value)
  queue.value = Array.from({ length: Math.min(props.count, Math.max(source.length, 1)) }, (_, i) => source[i % source.length]!).filter(Boolean)
  index.value = 0
  resetSyllable()
  finished.value = null
}

function resetSyllable() {
  // Expert goes straight to the tone; the other steps are shown, worked out, once it's answered.
  stepIndex.value = direct.value ? STEPS.length - 1 : 0
  answers.value = {}
  failedAt.value = null
  done.value = reveal.value
}

onMounted(() => {
  if (props.mode !== 'freestyle') start()
})

const syllable = computed(() => queue.value[index.value])
const letter = computed(() => (syllable.value ? letterById.get(syllable.value.letterId) : undefined))
const facts = computed(() => {
  const s = syllable.value
  const l = letter.value
  if (!s || !l) return null
  return {
    cls: effectiveClass(l.class, s.leading) as ConsonantClass,
    state: (isLive(s.length, s.final) ? 'live' : 'dead') as 'live' | 'dead',
    mark: s.mark as ToneMark,
    tone: s.tone,
  }
})

const correctFor = (step: Step): string => {
  const f = facts.value!
  return step === 'class' ? f.cls : step === 'state' ? f.state : step === 'mark' ? f.mark : f.tone
}

const step = computed(() => STEPS[stepIndex.value])

function answer(step: Step, value: string) {
  if (done.value || !syllable.value) return
  answers.value = { ...answers.value, [step]: value }
  if (value !== correctFor(step)) {
    failedAt.value = step
    done.value = true
    session.record(syllable.value.letterId, false)
    return
  }
  if (stepIndex.value === STEPS.length - 1) {
    done.value = true
    session.record(syllable.value.letterId, true)
    return
  }
  stepIndex.value += 1
}

function next() {
  if (!done.value) return
  if (index.value + 1 >= queue.value.length) {
    finished.value = session.finish(session.correct.value, { level: freestyle && !reveal.value ? difficulty.value : undefined })
    emit('complete', finished.value.outcome)
    return
  }
  index.value += 1
  resetSyllable()
}


// Each mark sits on the dotted circle ◌, as on the keyboard, so it never lands on a bracket or letter.
const markOptions = computed<QuizOption[]>(() => marksForLevel(level.value).map(m => ({
  id: m,
  thai: m === 'none' ? undefined : `◌${toneMarkChar[m]}`,
  label: t(`content.mark.${m}`),
})))
const stateOptions = computed<QuizOption[]>(() => [
  { id: 'live', label: t('content.syllableState.live') },
  { id: 'dead', label: t('content.syllableState.dead') },
])
const toneOptions = computed<QuizOption[]>(() => TONES.map(tn => ({ id: tn, label: t(`content.tone.${tn}`) })))

/** Why the syllable is live or dead, in words. */
const stateReason = computed(() => {
  const s = syllable.value
  if (!s) return ''
  if (s.final === null) return t(s.length === 'long' ? 'toneCalculator.reasonLongOpen' : 'toneCalculator.reasonShortOpen')
  if (['k', 't', 'p'].includes(s.final)) return t('toneCalculator.reasonStop', { final: s.final })
  return t('toneCalculator.reasonSonorant', { final: s.final })
})

const classReason = computed(() => {
  const s = syllable.value
  const l = letter.value
  if (!s || !l) return ''
  const base = t('toneCalculator.reasonClass', { letter: l.char, class: t(`content.class.${l.class}`).toLowerCase() })
  return s.leading ? `${base} ${t('toneCalculator.reasonLeading', { leading: s.leading, class: t(`content.class.${facts.value!.cls}`).toLowerCase() })}` : base
})

const ruleLine = computed(() => {
  const f = facts.value
  if (!f) return ''
  return t('toneCalculator.rule', {
    class: t(`content.class.${f.cls}`),
    state: t(`content.syllableState.${f.state}`).toLowerCase(),
    mark: t(`content.mark.${f.mark}`).toLowerCase(),
    tone: t(`content.tone.${f.tone}`).toLowerCase(),
  })
})

const stepLabel = (s: Step) => t(`toneCalculator.step.${s}`)
/** What a step row shows: the learner's answer, and the right one where it differs or was never reached. */
const rowFor = (s: Step): { given: string | null, right: string | null } => {
  if (reveal.value) return { given: null, right: correctFor(s) }
  if (direct.value && s !== 'tone') return { given: null, right: done.value ? correctFor(s) : null }
  const given = answers.value[s] ?? null
  const reachedEnd = done.value && failedAt.value !== null && STEPS.indexOf(s) >= STEPS.indexOf(failedAt.value)
  return { given, right: reachedEnd && given !== correctFor(s) ? correctFor(s) : null }
}
const answerText = (s: Step, value: string) =>
  s === 'class' ? t(`content.class.${value}`) : s === 'state' ? t(`content.syllableState.${value}`) : s === 'mark' ? t(`content.mark.${value}`) : t(`content.tone.${value}`)
</script>

<template>
  <div class="game">
    <GameFrame v-model:phase="phase" game-key="toneCalculator" :summary="summary" :status="roundStatus" :stats="barStats" @start="start">
      <template v-if="mode === 'freestyle'" #options>
        <LevelPicker v-model="difficulty" game-key="toneCalculator" />
        <label class="check"><input id="tc-reveal" v-model="reveal" type="checkbox"> {{ t('toneCalculator.reveal') }}</label>
      </template>

      <GameResult
        v-if="finished"
        :attempts="finished.outcome.attempts"
        :headline="t('gameUi.correctOf', { correct: finished.outcome.correct, total: finished.outcome.total })"
        :is-best="finished.isBest"
        :level-label="freestyle ? t(`difficulty.${difficulty}`) : undefined"
        :best-text="finished.best !== undefined ? t('gameUi.bestAt', { best: finished.best, level: t(`difficulty.${difficulty}`) }) : undefined"
        :hide-again="mode !== 'freestyle'"
        @again="start"
      />
      <template v-else-if="syllable && letter && facts">
        <ProgressBar hide-label :current="index + 1" :total="queue.length" />
        <ThaiText as="p" class="game__prompt">{{ syllable.thai }}</ThaiText>
        <p class="game__question">
          <template v-if="showRoman">{{ syllable.roman }} · </template>{{ t(`content.syllable.${syllable.id}`) }}
        </p>

        <!-- Expert hides the steps until the tone is answered, then shows the working. -->
        <ol v-show="!direct || done" class="steps">
          <li v-for="(s, i) in STEPS" :key="s" class="steps__item" :class="{ 'steps__item--current': !done && step === s, 'steps__item--failed': failedAt === s }">
            <span class="steps__label">{{ i + 1 }}. {{ stepLabel(s) }}</span>
            <span class="steps__answer">
              <span v-if="rowFor(s).given && rowFor(s).given !== correctFor(s)" class="steps__wrong">
                <span aria-hidden="true">✗</span> <s>{{ answerText(s, rowFor(s).given!) }}</s>
                <span class="visually-hidden">({{ t('common.yourAnswer') }})</span>
              </span>
              <span v-else-if="rowFor(s).given"><span aria-hidden="true">✓</span> {{ answerText(s, rowFor(s).given!) }}</span>
              <span v-if="rowFor(s).right"><span aria-hidden="true">→</span> {{ answerText(s, rowFor(s).right!) }}</span>
            </span>
          </li>
        </ol>

        <template v-if="!done">
          <p class="game__question" aria-live="polite">{{ t(`toneCalculator.ask.${step}`) }}</p>
          <ClassButtons v-if="step === 'class'" :label="stepLabel('class')" @choose="answer('class', $event)" />
          <QuizOptions v-else-if="step === 'state'" :key="`state-${index}`" :options="stateOptions" :label="stepLabel('state')" @choose="answer('state', $event)" />
          <QuizOptions v-else-if="step === 'mark'" :key="`mark-${index}`" :options="markOptions" :label="stepLabel('mark')" @choose="answer('mark', $event)" />
          <QuizOptions v-else :key="`tone-${index}`" :options="toneOptions" :label="stepLabel('tone')" @choose="answer('tone', $event)" />
        </template>

        <template v-else>
          <FeedbackLine v-if="!reveal" :state="failedAt ? 'wrong' : 'correct'">
            {{ ruleLine }}
            <PlayButton v-if="failedAt" icon :item-id="phraseId(syllable.thai)" :text="syllable.thai" :label="t('gameUi.hearAnswer', { name: syllable.roman })" :show-note="false" />
          </FeedbackLine>
          <p v-else class="rule">{{ ruleLine }}</p>
          <ul class="reasons">
            <li>{{ classReason }}</li>
            <li>{{ stateReason }}</li>
          </ul>
          <div class="game__actions">
            <NextButton :key="index" @next="next" />
          </div>
        </template>
      </template>
    </GameFrame>
  </div>
</template>

<style scoped lang="scss">
.steps {
  // 2 × 2 on phones, one row of four on wider screens, so the four steps take one or two short rows.
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-2;
  width: 100%;
  max-width: 44rem;

  @include from(640px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  margin: 0;
  padding: 0;
  list-style: none;
  text-align: left;

  &__item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0;
    min-height: 44px;
    padding: $space-1 $space-2;
    font-size: $text-sm;
    border: 2px solid var(--line);
    border-radius: $radius-control;

    &--current {
      border-color: var(--accent);
      font-weight: 700;
    }

    &--failed {
      border-style: dashed;
      border-color: var(--bad);
    }
  }

  &__answer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: $space-2;
    font-weight: 700;
  }

  &__wrong {
    color: var(--bad);
  }
}

.rule {
  margin: 0;
  font-weight: 700;
}

.reasons {
  max-width: 36rem;
  margin: 0;
  padding-left: $space-5;
  text-align: left;
  color: var(--muted);
}
</style>
