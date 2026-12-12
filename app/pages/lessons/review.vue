<script setup lang="ts">
import type { Attempt } from '#shared/types/progress'
import { weakest } from '#shared/utils/mastery'
import { quickQuestions, type QuickQuestion } from '~/utils/quickQuiz'

// Practise my weakest: ten items, overdue and weak first, each asked first and explained after a mistake.
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.lessons', to: '/lessons' }, { labelKey: 'review.crumb' }] })
usePageSeo({ titleKey: 'review.title', descriptionKey: 'review.description', noindex: true })
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const learned = useLearned()

const questions = ref<QuickQuestion[]>([])
const round = ref(0)
const score = ref<{ right: number, total: number } | null>(null)

function build() {
  // Only letters and vowels already learned; unseen ones (never answered yet) count as needing practice.
  const pool = [...learned.value]
  const ids = weakest(progress.data.mastery, Date.now(), pool, true).slice(0, 10)
  questions.value = quickQuestions(ids, pool)
  score.value = null
  round.value += 1
}
onMounted(() => {
  if (progress.loaded) build()
  else watch(() => progress.loaded, ok => ok && build(), { once: true })
})
// Enter: another round, once this one's score is up.
const actions = ref<HTMLElement | null>(null)
usePrimaryEnter(actions, () => !!score.value)

function done(attempts: Attempt[]) {
  progress.recordAttempts(attempts)
  score.value = { right: attempts.filter(a => a.correct).length, total: attempts.length }
}
</script>

<template>
  <div class="page review">
    <h1>{{ t('review.heading') }}</h1>
    <section class="game__stage">
      <template v-if="score">
        <h2 class="review__score">{{ t('gameUi.correctOf', { correct: score.right, total: score.total }) }}</h2>
        <p ref="actions" class="review__actions">
          <button type="button" class="btn btn--primary" aria-keyshortcuts="Enter" @click="build">{{ t('review.again') }}<KeyHint k="Enter" /></button>
          <NuxtLink :to="localePath('/lessons')" class="btn">{{ t('review.back') }}</NuxtLink>
        </p>
      </template>
      <QuickQuiz v-else-if="questions.length" :key="round" :questions="questions" context="review" @complete="done" />
      <p v-else-if="progress.loaded">
        {{ t('review.empty') }} <NuxtLink :to="localePath('/lessons')">{{ t('review.back') }}</NuxtLink>
      </p>
    </section>
  </div>
</template>

<style scoped lang="scss">
.review {
  h2 {
    margin: 0;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
    margin: 0;
  }
}
</style>
