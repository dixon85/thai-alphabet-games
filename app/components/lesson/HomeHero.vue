<script setup lang="ts">
import { allLessons, countLessonsDone, unitById } from '#content/curriculum'
import { bestResult } from '~/utils/lessonPlan'
import { timeAgo } from '~/utils/relativeTime'

// The home page's main action. The prerendered page (and a new learner) gets Start Lessons; once saved progress
// shows lessons done, it becomes Continue Lessons with where they are and a few stats. Space is reserved for the
// stats from the start, so nothing below moves when they appear.
const { t, localeProperties } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const next = useNextStep()
const { stepPath, stepLabel, unitName } = usePathNames()

const started = computed(() => progress.loaded && (Object.keys(progress.data.lessons).length > 0 || progress.data.placement !== null))
const done = computed(() => countLessonsDone(progress.data.lessons))
const learned = computed(() => {
  const lessons = allLessons.filter(l => progress.data.lessons[l.id])
  return { letters: lessons.filter(l => l.kind === 'letter').length, vowels: lessons.filter(l => l.kind === 'vowel').length }
})
const latest = computed(() => {
  const r = progress.data.results.at(-1)
  if (!r) return null
  return { unit: unitName(unitById.get(r.unitId)!), grade: bestResult(progress.data.results, r.unitId)!.grade }
})
const lastStudied = computed(() => {
  const times = Object.values(progress.data.lessons).map(l => l.at)
  // In the locale's own language tag (en-GB: 29 Nov 2026).
  return times.length ? new Intl.DateTimeFormat(localeProperties.value.language, { dateStyle: 'medium' }).format(Math.max(...times)) : null
})
const file = useProgressFile()
const savedWhen = computed(() => {
  const at = file.meta.value.lastSavedAt
  return at === null ? t('home.savedNever') : timeAgo(at, Date.now(), localeProperties.value.language ?? 'en', t('progressFile.justNow'))
})
// "Set 2 · ฉ chɔ̌ɔ chìng": the same Next up as /lessons.
const nextLabel = computed(() => (next.value ? stepLabel(next.value) : null))
</script>

<template>
  <div class="hero-cta">
    <p class="hero-cta__actions">
      <NuxtLink v-if="started && next" :to="stepPath(next)" class="btn btn--primary hero-cta__main">{{ t('home.continue') }}</NuxtLink>
      <NuxtLink v-else :to="localePath('/lessons')" class="btn btn--primary hero-cta__main">{{ started ? t('home.toLessons') : t('home.start') }}</NuxtLink>
      <NuxtLink :to="localePath('/games')" class="btn">{{ t('home.playGames') }}</NuxtLink>
    </p>
    <dl v-if="started" class="hero-cta__stats">
      <div v-if="nextLabel" class="hero-cta__next"><dt>{{ t('home.statNext') }}</dt><dd>{{ nextLabel }}</dd></div>
      <div><dt>{{ t('home.statLessons') }}</dt><dd>{{ t('home.ofTotal', { n: done, total: allLessons.length }) }}</dd></div>
      <div><dt>{{ t('home.statLetters') }}</dt><dd>{{ t('home.ofTotal', { n: learned.letters, total: 44 }) }}</dd></div>
      <div><dt>{{ t('home.statVowels') }}</dt><dd>{{ learned.vowels }}</dd></div>
      <div v-if="latest"><dt>{{ t('home.statGrade') }}</dt><dd>{{ latest.grade }} · {{ latest.unit }}</dd></div>
      <div v-if="lastStudied"><dt>{{ t('home.statLast') }}</dt><dd>{{ lastStudied }}</dd></div>
      <div v-if="file.metaLoaded.value"><dt>{{ t('home.statSaved') }}</dt><dd><NuxtLink :to="`${localePath('/settings')}#progress-file`">{{ savedWhen }}</NuxtLink></dd></div>
    </dl>
    <p v-else class="hero-cta__about">{{ t('home.pathAbout') }}</p>
  </div>
</template>

<style scoped lang="scss">
.hero-cta {
  display: grid;
  gap: $space-4;
  // Room for the stats from the first paint, so the page doesn't shift when they arrive.
  min-height: 9.5rem;
  align-content: start;

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
    margin: 0;
  }

  &__main {
    font-size: $text-lg;
  }

  &__about {
    margin: 0;
    color: var(--muted);
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: $space-2 $space-4;
    margin: 0;

    div {
      display: grid;
    }

    dt {
      color: var(--muted);
      font-size: $text-sm;
    }

    dd {
      margin: 0;
      font-weight: 700;
    }
  }

  // "Set 2 · ฉ chɔ̌ɔ chìng" is longer than the other stats: a row of its own, with the figures below.
  &__next {
    grid-column: 1 / -1;
  }
}
</style>
