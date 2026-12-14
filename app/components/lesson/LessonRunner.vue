<script setup lang="ts">
import type { Component } from 'vue'
import type { LessonRef } from '#shared/types/content'
import type { Attempt, GameId } from '#shared/types/progress'
import { unitById } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import { typingWeakest } from '#shared/utils/mastery'
import { lessonContextKey } from '~/utils/lessonContext'
import { findKeyDrill, lessonSteps, lookAlikesOf, resumeStep, tipCardLessons, type LessonStep } from '~/utils/lessonPlan'
import { quickQuestions, repeatQuestions, type QuickFormat } from '~/utils/quickQuiz'
import { vowelOnConsonant } from '~/utils/questions'
import type { CoachTip } from '~/components/lesson/CoachTips.vue'
import type { GameOutcome } from '~/composables/useGameSession'

// Each game's code loads when a step first needs it, so opening a lesson or set practice doesn't download them all (Stage 6.2).
const SoundQuiz = defineAsyncComponent(() => import('~/components/games/SoundQuiz.vue'))
const ListeningQuiz = defineAsyncComponent(() => import('~/components/games/ListeningQuiz.vue'))
const ClassSort = defineAsyncComponent(() => import('~/components/games/ClassSort.vue'))
const ToneCalculator = defineAsyncComponent(() => import('~/components/games/ToneCalculator.vue'))
const VowelMatch = defineAsyncComponent(() => import('~/components/games/VowelMatch.vue'))
const TypingDojo = defineAsyncComponent(() => import('~/components/games/TypingDojo.vue'))
// Find the key is never a lesson's first step, so it loads when reached, like the games (Stage 6.4: keeps every
// lesson page, the introduction's included, within the 180 KB JavaScript budget).
const FindKey = defineAsyncComponent(() => import('~/components/lesson/FindKey.vue'))
// Lesson complete too (with its save card), which comes last.
const LessonComplete = defineAsyncComponent(() => import('~/components/lesson/LessonComplete.vue'))


// One lesson: warm-up, card (or slides), the lesson games, find the key, lesson complete. Left part-way, it
// resumes at the same step. Answers are saved after every step and update how well each item is known.
const props = defineProps<{ lesson: LessonRef }>()
const { t, te } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const settings = useSettingsStore()
const audio = useAudio()
const playing = usePlaying()
const learned = useLearned()

const unit = unitById.get(props.lesson.unitId)!
const letter = letterById.get(props.lesson.item)
const vowel = vowelById.get(props.lesson.item)
const GAMES: Partial<Record<GameId, Component>> = {
  'sound-quiz': SoundQuiz,
  'listening-quiz': ListeningQuiz,
  'class-sort': ClassSort,
  'tone-calculator': ToneCalculator,
  'vowel-match': VowelMatch,
}

const steps = ref<LessonStep[]>([])
const index = ref(0)
const startedAt = ref(Date.now())
/** The current step has finished and waits for Continue (games show their result first). */
const cardPlayed = ref(false)

// Plan the lesson once the saved progress has loaded (the warm-up depends on it).
function plan() {
  const now = Date.now()
  steps.value = lessonSteps(props.lesson, { mastery: progress.data.mastery, learned: learned.value, now, listening: settings.settings.listeningQuiz })
  const open = progress.data.openLesson
  const resume = resumeStep(steps.value, open, props.lesson.id)
  if (open && resume !== null) {
    index.value = resume
    startedAt.value = open.at
  }
  else {
    progress.setOpenLesson({ lessonId: props.lesson.id, step: 0, at: now })
  }
}
const root = ref<HTMLElement | null>(null)
onMounted(() => {
  watch(step, s => s && void nextTick(toStage), { once: true })
  if (progress.loaded) plan()
  else watch(() => progress.loaded, ok => ok && plan(), { once: true })
})
onBeforeUnmount(() => (playing.value = false))

const step = computed(() => steps.value[index.value])
// The bar: where the learner is ("Set 1 · ข"), and how far through the lesson ("3/7").
const { unitName, lessonShort } = usePathNames()
const stepLabel = computed(() => `${unitName(unit)} · ${lessonShort(props.lesson)}`)
const stepProgress = computed(() => ({
  short: `${index.value + 1}/${steps.value.length}`,
  long: t('lesson.step', { n: index.value + 1, total: steps.value.length }),
}))

/** × in the game bar. Mid-lesson it saves the place to resume; on the Lesson complete screen there is nothing
 * left to resume (the lesson is already recorded as done), so it clears it. */
function leave() {
  if (step.value?.kind === 'complete') {
    if (progress.data.openLesson?.lessonId === props.lesson.id) progress.setOpenLesson(null)
  }
  else {
    progress.setOpenLesson({ lessonId: props.lesson.id, step: index.value, at: startedAt.value })
  }
  void navigateTo(localePath(`/lessons/${unit.id}`))
}
provide(lessonContextKey, {
  step: stepLabel,
  progress: stepProgress,
  leaveLabel: computed(() => t('lesson.leave')),
  leave,
  // A finished game's results show this in place of Play again.
  continueLabel: computed(() => t('lesson.continue')),
  next: () => advance(),
})

function save(attempts: readonly Attempt[]) {
  progress.recordAttempts(attempts)
}

function advance() {
  index.value += 1
  if (step.value?.kind === 'complete') complete()
  else progress.setOpenLesson({ lessonId: props.lesson.id, step: index.value, at: startedAt.value })
  void nextTick(toStage)
}

// Line each step's box up with the top of the screen, as a game does when it starts (the site header is
// hidden in a lesson), so a whole step fits on a phone.
function toStage() {
  const stage = root.value?.querySelector<HTMLElement>('.game__stage')
  if (stage) window.scrollTo({ top: Math.max(0, stage.getBoundingClientRect().top + window.scrollY - 8) })
}

function onGame(outcome: GameOutcome) {
  save(outcome.attempts.map(a => ({ ...a, unitId: unit.id })))
}
function onQuiz(attempts: Attempt[]) {
  save(attempts)
  advance()
}

// The Listening Quiz needs sound: without a Thai voice (and no recording) it is skipped, with a notice.
const listeningUnavailable = computed(() => audio.voicesLoaded.value && !audio.canPlay(props.lesson.item))

// --- Lesson complete ------------------------------------------------------------------------------------
const result = ref<{ accuracy: number, newItem: number, scored: boolean } | null>(null)
function complete() {
  const mine = progress.data.attempts.filter(a => a.context === 'lesson' && a.unitId === unit.id && a.at >= startedAt.value)
  const acc = (list: Attempt[]) => (list.length ? list.filter(a => a.correct).length / list.length : 1)
  const isItem = props.lesson.kind === 'letter' || props.lesson.kind === 'vowel'
  const newOnes = isItem ? mine.filter(a => a.itemId === props.lesson.item) : mine
  // A lesson with nothing to answer (the introduction, Live and dead) shows no score.
  result.value = { accuracy: acc(mine), newItem: acc(newOnes), scored: mine.length > 0 }
  progress.completeLesson(props.lesson.id, result.value.accuracy, result.value.newItem)
}

// Practise again: a minute on the new item and its look-alikes, asked first and explained after a mistake.
const practising = ref(false)
const practiseQuestions = computed(() => {
  const format: QuickFormat = vowel ? 'vowelSound' : 'letterName'
  return repeatQuestions([props.lesson.item, ...lookAlikesOf(props.lesson.item)], 6, [], format)
})
function practised(attempts: Attempt[]) {
  save(attempts)
  practising.value = false
  if (result.value) result.value = { ...result.value, newItem: Math.max(result.value.newItem, 0.7) }
}

// The card from the keyboard: R plays it (the card's own shortcut), Enter continues once it may.
const heardCard = computed(() => cardPlayed.value || listeningUnavailable.value)
// While the card's tips are showing, Continue waits for Got it or Don't show tips again (Stage 6.4.4).
const canContinue = computed(() => heardCard.value && !showTips.value)
const cardWait = computed(() => {
  if (showTips.value) return heardCard.value ? t('lesson.tipsFirst') : t('lesson.tipsAndPlayFirst')
  return t('lesson.playFirst')
})
useShortcuts({ enter: () => (canContinue.value ? advance() : false) }, () => step.value?.kind === 'card')

// Tips on reading the card (drawn with the card, not loaded after it: a tip panel painted later became the
// page's largest paint, 4.9 s in Lighthouse; Stage 6.3.2): on the first letter card and the first vowel card a learner meets (ก and อา from
// the start; another letter after the placement check). Once done, or "Don't show tips again", not again
// (Settings → Show tips again brings them back).
const CARD_TIPS = { letter: 'card-letter', vowel: 'card-vowel' } as const
/** Set by Don't show tips again (finishing a tour with Got it doesn't turn tips off). */
const TIPS_OFF = 'card-tips-off'
const tipId = letter ? CARD_TIPS.letter : CARD_TIPS.vowel
const showTips = computed(() => step.value?.kind === 'card' && settings.loaded && !settings.settings.seenTips.includes(tipId))
const cardBox = ref<HTMLElement | null>(null)
// Tips mention keys ("or R") only where a keyboard is likely (Stage 6.4).
const showKeys = useShowKeys()
const tipBody = (key: string, p: Record<string, string>) => t(showKeys.value && te(`${key}.bodyKeys`) ? `${key}.bodyKeys` : `${key}.body`, p)
const cardTips = computed<CoachTip[]>(() => {
  if (letter) {
    const p = { char: letter.char, name: letter.nameRoman, word: letter.pictureWord, meaning: t(`content.letter.${letter.id}.meaning`) }
    return (['picture', 'name', 'class', 'sounds', 'key'] as const).map(target => ({ target, title: t(`coach.letter.${target}.title`), body: tipBody(`coach.letter.${target}`, p) }))
  }
  if (!vowel) return []
  const p = {
    form: vowel.form,
    onKo: vowel.position.length ? vowelOnConsonant(vowel) : vowel.form,
    roman: vowel.roman,
    length: t(`content.length.${vowel.length}`),
    position: vowel.position.length ? vowel.position.map(pos => t(`content.position.${pos}`)).join(', ') : t('vowelCard.positionNone'),
  }
  const targets = vowel.examples.length ? (['form', 'name', 'position', 'examples'] as const) : (['form', 'name', 'position'] as const)
  return targets.map(target => ({ target, title: t(`coach.vowel.${target}.title`), body: tipBody(`coach.vowel.${target}`, p) }))
})
// While tips are off, the cards that would have had them say so, with the way back (Stage 6.4.2: shown only
// straight after Don't show tips again, it was gone when the lesson was opened again, and a learner couldn't
// tell the lesson ever had tips). Settings → Show tips again, and Reset progress, clear it.
const tipsOff = computed(() => step.value?.kind === 'card' && settings.loaded
  && settings.settings.seenTips.includes(TIPS_OFF)
  && tipCardLessons(progress.data.placement?.startUnitId).includes(props.lesson.id))
function tipsDone(neverAgain: boolean) {
  for (const id of neverAgain ? [...Object.values(CARD_TIPS), TIPS_OFF] : [tipId]) settings.markTipSeen(id)
}

const warmupQuestions = computed(() => (step.value?.kind === 'warmup' ? quickQuestions(step.value.items, step.value.items) : []))
const quizQuestions = computed(() => {
  const s = step.value
  if (s?.kind !== 'quiz' || !s.items.length) return []
  return repeatQuestions(s.items, s.count, s.items, s.format)
})
// Built once when the step starts: weak keys (from typing answers so far) are mixed in more often. Not a
// computed over the attempts, which would rebuild the text, and restart the typing, at every key press.
const drillText = ref<ReturnType<typeof findKeyDrill>>([])
watch(step, (s) => {
  if (s?.kind !== 'findKey') return
  const weak = typingWeakest(progress.data.attempts).map(id => letterById.get(id)?.char).filter((c): c is string => !!c)
  drillText.value = findKeyDrill(s.chars, props.lesson.id, Math.random, weak)
}, { immediate: true })
// The set's own letters are always said by their full name in its typing.
const setLetters = unit.letters
</script>

<template>
  <div v-if="step" ref="root" class="lesson">
    <!-- Warm-up -->
    <LessonStage v-if="step.kind === 'warmup'" :key="`w${index}`">
      <h2 class="visually-hidden">{{ t('lesson.warmup') }}</h2>
      <QuickQuiz :questions="warmupQuestions" context="warmup" :unit-id="unit.id" @complete="onQuiz">
        <template #actions>
          <button type="button" class="btn btn--link" @click="advance">{{ t('lesson.skipWarmup') }}</button>
        </template>
      </QuickQuiz>
    </LessonStage>

    <!-- Card -->
    <LessonStage v-else-if="step.kind === 'card'" :key="`c${index}`">
      <!-- No keyboard map here: the lesson's "find the key" step shows the key properly, and the card fits the screen. -->
      <div ref="cardBox" class="lesson__card">
        <LetterCard v-if="letter" :letter="letter" :show-keyboard="false" @played="cardPlayed = true" />
        <VowelCard v-else-if="vowel" :vowel="vowel" :link-partner="false" @played="cardPlayed = true" />
      </div>
      <CoachTips v-if="showTips" :tips="cardTips" :root="cardBox" @done="tipsDone" />
      <p class="game__actions lesson__continue">
        <button type="button" class="btn btn--primary" :disabled="!canContinue" :aria-describedby="!canContinue ? 'card-hint' : undefined" aria-keyshortcuts="Enter" @click="advance">
          {{ t('lesson.continue') }}<KeyHint k="Enter" />
        </button>
        <span v-if="!canContinue" id="card-hint" class="lesson__hint">{{ cardWait }}</span>
        <KeysOnly class="lesson__hint">{{ t('lesson.cardKeys') }}</KeysOnly>
        <!-- In the Continue block, 4 px under the hints: as a line of its own it made ก's card 6 px too tall for
             an iPhone SE (Stage 6.4.2). A live region kept in place, so it's announced when it appears. -->
        <span role="status" class="lesson__hint lesson__tips-off">
          <template v-if="tipsOff">
            {{ t('lesson.tipsOff') }} <NuxtLink :to="`${localePath('/settings')}#tips-again`">{{ t('lesson.tipsOffLink') }}</NuxtLink>
          </template>
        </span>
      </p>
    </LessonStage>

    <!-- Slides (concepts, Keyboard basics) -->
    <LessonStage v-else-if="step.kind === 'slides'" :key="`s${index}`">
      <LessonSlides :kind="lesson.kind === 'keyboard' ? 'keyboard' : 'concept'" :item="lesson.item" :practice-next="steps[index + 1]?.kind !== 'complete'" @done="advance" />
    </LessonStage>

    <!-- The introduction has its own page and runner (pages/lessons/intro/[item].vue, IntroRunner). -->

    <!-- A short quiz (short/long, final sounds) -->
    <LessonStage v-else-if="step.kind === 'quiz'" :key="`q${index}`">
      <h2 class="visually-hidden">{{ t(`lesson.quiz.${step.format}`) }}</h2>
      <QuickQuiz :questions="quizQuestions" context="lesson" :unit-id="unit.id" @complete="onQuiz" />
    </LessonStage>

    <!-- The Listening Quiz can't run without sound -->
    <LessonStage v-else-if="step.kind === 'game' && step.game === 'listening-quiz' && listeningUnavailable" :key="`n${index}`">
      <p>{{ t('lesson.listeningSkipped') }}</p>
      <p class="game__actions"><NextButton :label="t('lesson.continue')" @next="advance" /></p>
    </LessonStage>

    <!-- A game -->
    <template v-else-if="step.kind === 'game'">
      <component :is="GAMES[step.game]" :key="`g${index}`" mode="lesson" :unit-id="unit.id" v-bind="step.props" @complete="onGame" />
    </template>

    <!-- Find the key -->
    <template v-else-if="step.kind === 'findKey'">
      <FindKey :key="`f${index}`" :chars="step.chars" :text="drillText" :unit-id="unit.id" :full-names="setLetters" @complete="onGame" />
    </template>

    <!-- Keyboard basics typing -->
    <template v-else-if="step.kind === 'typing'">
      <TypingDojo :key="`t${index}`" mode="lesson" :text="step.text" :unit-id="unit.id" @complete="onGame" />
    </template>

    <!-- Lesson complete -->
    <LessonStage v-else-if="step.kind === 'complete'" key="done">
      <QuickQuiz v-if="practising" :questions="practiseQuestions" context="review" :unit-id="unit.id" @complete="practised" />
      <LessonComplete v-else-if="result" :lesson="lesson" :accuracy="result.accuracy" :new-item-accuracy="result.newItem" :scored="result.scored" @practise="practising = true" />
    </LessonStage>
  </div>
</template>

<style scoped lang="scss">
.lesson {
  display: grid;
  gap: $space-4;

  &__title {
    margin: 0;
    font-size: $text-xl;
  }

  &__card {
    display: contents;
  }

  &__continue {
    display: grid;
    justify-items: center;
    gap: $space-1;
  }

  &__hint {
    color: var(--muted);
    font-size: $text-sm;
  }

  // A single tight line, so ก's card still fits an iPhone SE with it and the "play first" hint (Stage 6.4.2).
  &__tips-off {
    line-height: 1.2;
    text-align: center;
  }

}
</style>
