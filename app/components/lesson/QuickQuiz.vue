<script setup lang="ts">
import type { Attempt, AttemptContext } from '#shared/types/progress'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import type { QuizOption } from '~/components/common/QuizOptions.vue'
import { FORMAT_GAME, type QuickQuestion } from '~/utils/quickQuiz'
import { vowelOnConsonant } from '~/utils/questions'
import { newId } from '~/utils/id'

// A short quiz outside the games: the lesson warm-up, the placement check, Practise my weakest, Practise
// again, and the short/long and final-sound checks. Items are always asked first; with `reveal`, a mistake
// shows the item's card in brief, as the explanation (retrieval before re-reading).
const props = withDefaults(defineProps<{
  questions: readonly QuickQuestion[]
  context: AttemptContext
  unitId?: string | null
  /** Offer "I don't know" (placement), so guessing doesn't place a learner too far ahead. */
  unsure?: boolean
  /** After a mistake, show the item in brief. */
  reveal?: boolean
}>(), { unitId: null, unsure: false, reveal: true })

const emit = defineEmits<{ answer: [attempt: Attempt], complete: [attempts: Attempt[]] }>()
const { t } = useI18n()
const showRoman = useRomanisation()

// Which question is showing; a parent can bind it to show its own progress (the placement check's "3/5").
const index = defineModel<number>('index', { default: 0 })
const chosen = ref<string | null>(null)
const attempts = ref<Attempt[]>([])
const UNSURE = '__unsure'

const question = computed(() => props.questions[index.value])
const letter = computed(() => (question.value ? letterById.get(question.value.itemId) : undefined))
const vowel = computed(() => (question.value ? vowelById.get(question.value.itemId) : undefined))
const isCorrect = computed(() => chosen.value !== null && chosen.value === question.value?.answerId)
const meaning = (id: string) => t(`content.letter.${id}.meaning`)

const options = computed<QuizOption[]>(() => {
  const q = question.value
  if (!q) return []
  return q.optionIds.map((id): QuizOption => {
    switch (q.format) {
      case 'letterName': {
        const l = letterById.get(id)!
        return showRoman.value ? { id, label: l.nameRoman, sub: `${l.image} ${meaning(id)}` } : { id, label: `${l.image} ${meaning(id)}` }
      }
      case 'nameLetter':
        return { id, thai: letterById.get(id)!.char }
      case 'letterClass':
        return { id, label: t(`content.class.${id}`) }
      case 'finalSound':
        return { id, label: id }
      case 'shortLong':
        return { id, label: t(`content.length.${id}`) }
      case 'vowelSound': {
        const v = vowelById.get(id)!
        return { id, label: v.roman, sub: t(`content.length.${v.length}`) }
      }
    }
  })
})

const questionText = computed(() => (question.value ? t(`quickQuiz.${question.value.format}`) : ''))

function choose(id: string) {
  const q = question.value
  if (!q || chosen.value) return
  chosen.value = id
  const attempt: Attempt = {
    id: newId(),
    itemId: q.itemId,
    game: FORMAT_GAME[q.format],
    context: props.context,
    unitId: props.unitId,
    correct: id === q.answerId,
    at: Date.now(),
  }
  attempts.value.push(attempt)
  emit('answer', attempt)
  // A right answer moves on by itself after 1.2 s, like the Sound Quiz; a mistake (or "I don't know") waits
  // for Next, so there's time to read the answer.
  if (attempt.correct) advanceTimer = setTimeout(next, ADVANCE_MS)
}

const ADVANCE_MS = 1200
let advanceTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(advanceTimer))

function next() {
  clearTimeout(advanceTimer)
  if (!chosen.value) return
  if (index.value + 1 >= props.questions.length) {
    emit('complete', [...attempts.value])
    return
  }
  index.value += 1
  chosen.value = null
}

// An empty quiz (nothing to ask) finishes straight away.
onMounted(() => {
  if (props.questions.length === 0) emit('complete', [])
})
</script>

<template>
  <div v-if="question" class="quick">
    <ProgressBar hide-label :current="index + 1" :total="questions.length" />

    <!-- The prompt; after a mistake (with `reveal`), the item in brief takes its place, so the height stays put.
         The explanation comes after the attempt, never before it. -->
    <div v-if="reveal && chosen && !isCorrect" class="quick__reveal" role="note">
      <template v-if="letter">
        <span class="quick__reveal-pic" aria-hidden="true">{{ letter.image }}</span>
        <span><ThaiText class="quick__reveal-thai">{{ letter.char }}</ThaiText> {{ letter.nameRoman }} · {{ meaning(letter.id) }}</span>
        <ClassBadge :cls="letter.class" />
      </template>
      <template v-else-if="vowel">
        <span><ThaiText class="quick__reveal-thai">{{ vowel.form }}</ThaiText> {{ vowel.roman }} · {{ t(`content.length.${vowel.length}`).toLowerCase() }}</span>
        <span v-if="vowel.examples[0]"><ThaiText>{{ vowel.examples[0].thai }}</ThaiText> {{ vowel.examples[0].roman }}</span>
      </template>
    </div>
    <template v-else-if="question.format === 'nameLetter' && letter">
      <PictureWord :image="letter.image" :alt="meaning(letter.id)" size="md" />
      <p class="game__prompt game__prompt--text">
        <template v-if="showRoman">{{ letter.nameRoman }} · </template>{{ meaning(letter.id) }}
      </p>
    </template>
    <ThaiText v-else-if="letter" as="p" class="game__prompt">{{ letter.char }}</ThaiText>
    <ThaiText v-else-if="vowel" as="p" class="game__prompt">{{ vowelOnConsonant(vowel) }}</ThaiText>

    <div class="game__say">
      <p v-if="!chosen" class="game__question">{{ questionText }}</p>
      <FeedbackLine compact :state="chosen ? (isCorrect ? 'correct' : 'wrong') : null">
        <span v-if="!isCorrect" class="visually-hidden">{{ t('soundQuiz.answerWas') }}</span>
        <template v-if="letter">
          <ThaiText>{{ letter.char }}</ThaiText>
          <template v-if="question.format === 'letterClass'">{{ ` · ${t(`content.class.${letter.class}`).toLowerCase()}` }}</template>
          <template v-else-if="question.format === 'finalSound'">{{ ` ${t('quickQuiz.endsAs', { sound: question.answerId })}` }}</template>
          <template v-else>{{ ` ${showRoman ? `${letter.nameRoman} · ` : ''}${meaning(letter.id)}` }}</template>
          <PlayButton v-if="!isCorrect" icon :item-id="letter.id" :label="t('gameUi.hearAnswer', { name: letter.nameRoman })" :show-note="false" />
        </template>
        <template v-else-if="vowel">
          <ThaiText>{{ vowelOnConsonant(vowel) }}</ThaiText>{{ ` g${vowel.roman} · ${t(`content.length.${vowel.length}`).toLowerCase()}` }}
          <PlayButton v-if="!isCorrect" icon :item-id="vowel.id" :label="t('gameUi.hearAnswer', { name: vowel.roman })" :show-note="false" />
        </template>
      </FeedbackLine>
    </div>

    <QuizOptions :options="options" :chosen="chosen" :correct="chosen ? question.answerId : null" :label="t('gameUi.answers')" @choose="choose" />

    <div class="game__actions">
      <template v-if="!chosen">
        <button v-if="unsure" type="button" class="btn" @click="choose(UNSURE)">{{ t('quickQuiz.unsure') }}</button>
        <!-- Extra actions before answering (the warm-up's Skip) share the row Next appears in. -->
        <slot name="actions" />
      </template>
      <NextButton v-else :key="index" @next="next" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.quick {
  // Its parts sit straight in the stage's grid, with the games' spacing (tighter on short screens).
  display: contents;

  &__reveal {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: $space-2 $space-3;
    min-height: 5rem;
    padding: $space-2 $space-3;
    border: 1px solid var(--line);
    border-radius: $radius-control;
    background: var(--bg);
  }

  &__reveal-pic {
    font-size: 1.75rem;
    line-height: 1;
  }

  &__reveal-thai {
    font-size: $text-lg;
    font-weight: 700;
  }
}
</style>
