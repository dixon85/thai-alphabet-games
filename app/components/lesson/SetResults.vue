<script setup lang="ts">
import type { Unit } from '#shared/types/content'
import { lessonsOf } from '#content/curriculum'
import { catalogue } from '~/utils/catalogue'
import { itemLabel } from '~/utils/itemLabel'
import { bestResult, nextGradedUnit } from '~/utils/lessonPlan'

// A set's results: the set grade, each item's accuracy, grade and weakest game, and the recommendation as the
// main button with the other choice beside it.
const props = defineProps<{ unit: Unit }>()
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const next = useNextStep()
const { unitName, stepPath, lessonPath } = usePathNames()

const result = computed(() => progress.data.results.filter(r => r.unitId === props.unit.id).at(-1))
const best = computed(() => bestResult(progress.data.results, props.unit.id))
const gameName = (game: string | null) => {
  const entry = catalogue.find(c => c.game === game)
  return entry ? t(`games.${entry.key}.name`) : ''
}
const rows = computed(() => [...(result.value?.items ?? [])].sort((a, b) => a.accuracy - b.accuracy).map(i => ({ ...i, ...itemLabel(i.itemId) })))
const carried = computed(() => {
  const nextUnit = nextGradedUnit(props.unit.id)
  return nextUnit ? (progress.data.carryOver[nextUnit.id] ?? []).map(id => itemLabel(id).thai).join(' ') : ''
})
const repeatTo = computed(() => lessonPath(lessonsOf(props.unit)[0]!))
const nextTo = computed(() => (next.value ? stepPath(next.value) : localePath('/lessons')))
// The romanisation suggestion comes once, after Set 3 (Stage 6.4).
const ROMANISATION_TIP_UNIT = 'set-3'
const heading = ref<HTMLElement | null>(null)
onMounted(() => heading.value?.focus())
// Enter takes the recommended step (the save card below has its own button).
const actions = ref<HTMLElement | null>(null)
usePrimaryEnter(actions)
</script>

<template>
  <article class="page results" :aria-busy="!progress.loaded">
    <h1 ref="heading" tabindex="-1">{{ t('results.heading', { unit: unitName(unit) }) }}</h1>
    <template v-if="result">
      <p class="results__grade">
        <span class="results__letter">{{ result.grade }}</span>
        <span>{{ t('results.accuracy', { percent: Math.round(result.accuracy * 100) }) }}</span>
      </p>
      <p v-if="best && best.id !== result.id" class="results__best">{{ t('results.best', { grade: best.grade, percent: Math.round(best.accuracy * 100) }) }}</p>

      <p class="results__why">{{ t(`results.why.${result.recommendation}`) }}</p>
      <p v-if="result.recommendation === 'nextWithReview' && carried" class="results__why">{{ t('results.carried', { items: carried }) }}</p>
      <p ref="actions" class="results__actions">
        <template v-if="result.recommendation === 'repeat'">
          <NuxtLink :to="repeatTo" class="btn btn--primary" aria-keyshortcuts="Enter">{{ t('results.repeat') }}<KeyHint k="Enter" /></NuxtLink>
          <NuxtLink :to="nextTo" class="btn">{{ t('results.next') }}</NuxtLink>
        </template>
        <template v-else>
          <NuxtLink :to="nextTo" class="btn btn--primary" aria-keyshortcuts="Enter">{{ result.recommendation === 'nextWithReview' ? t('results.nextWithReview') : t('results.next') }}<KeyHint k="Enter" /></NuxtLink>
          <NuxtLink :to="repeatTo" class="btn">{{ t('results.repeat') }}</NuxtLink>
        </template>
      </p>
      <RomanisationTip v-if="unit.id === ROMANISATION_TIP_UNIT" />
      <ReadNowWords :unit-id="unit.id" />
      <SaveCard reason="unit" />

      <h2>{{ t('results.itemsHeading') }}</h2>
      <table class="results__table">
        <thead>
          <tr>
            <th scope="col">{{ t('results.item') }}</th>
            <th scope="col">{{ t('results.itemAccuracy') }}</th>
            <th scope="col">{{ t('results.itemGrade') }}</th>
            <th scope="col">{{ t('results.weakestGame') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.itemId">
            <th scope="row"><ThaiText class="results__thai">{{ r.thai }}</ThaiText> {{ r.roman }}</th>
            <td>{{ Math.round(r.accuracy * 100) }}%</td>
            <td>{{ r.grade }}</td>
            <td>{{ r.accuracy < 1 ? gameName(r.weakestGame) : '' }}</td>
          </tr>
        </tbody>
      </table>
    </template>
    <p v-else-if="progress.loaded">
      {{ t('results.none') }}
      <NuxtLink :to="localePath(`/lessons/${unit.id}/practice`)">{{ t('lessons.startPractice') }}</NuxtLink>
    </p>
  </article>
</template>

<style scoped lang="scss">
.results {
  h1:focus {
    outline: none;
  }

  h2,
  p {
    margin: 0;
  }

  &__grade {
    display: flex;
    align-items: baseline;
    gap: $space-3;
    font-size: $text-lg;
    font-weight: 700;
  }

  &__letter {
    font-family: $font-display;
    font-size: $text-3xl;
    color: var(--accent);
  }

  &__best,
  &__why {
    color: var(--muted);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
  }

  &__table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: $space-2 $space-3;
      border-bottom: 1px solid var(--line);
      text-align: start;
    }

    thead th {
      color: var(--muted);
      font-size: $text-sm;
    }
  }

  &__thai {
    font-size: $text-lg;
    font-weight: 700;
  }
}
</style>
