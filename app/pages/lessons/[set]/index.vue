<script setup lang="ts">
import { isGradedUnit, lessonsOf, unitById } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import { bestResult, unitStatus } from '~/utils/lessonPlan'
import { slugOf } from '~/utils/slugs'
import { unitCrumb } from '~/utils/unitCrumb'

// A unit's overview: what it teaches (prerendered, with links to each letter's page), and, once progress has
// loaded in the browser, each lesson's status, Start or Resume, set practice and the latest result.
definePageMeta({
  breadcrumbs: [{ labelKey: 'nav.lessons', to: '/lessons' }, { label: unitCrumb }],
  validate: route => unitById.has(String(route.params.set)),
})

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const state = usePathState()
const { unitName, unitTopic, lessonName, lessonPath } = usePathNames()

const unit = computed(() => unitById.get(String(route.params.set))!)
const lessons = computed(() => lessonsOf(unit.value))
const graded = computed(() => isGradedUnit(unit.value))
const params = computed(() => ({ unit: unitName(unit.value), topic: unitTopic(unit.value) }))
usePageSeo({ titleKey: 'lessons.unitTitle', descriptionKey: 'lessons.unitDescription', params })

const letters = computed(() => unit.value.letters.map(id => letterById.get(id)!))
const vowels = computed(() => unit.value.vowels.map(id => vowelById.get(id)!))

const loaded = computed(() => progress.loaded)
const status = computed(() => unitStatus(unit.value, state.value))
const open = computed(() => progress.data.openLesson)
const firstToDo = computed(() => lessons.value.find(l => !progress.data.lessons[l.id]))
const resumeLesson = computed(() => (open.value ? lessons.value.find(l => l.id === open.value!.lessonId) : undefined))
const primary = computed(() => {
  if (resumeLesson.value) return { to: lessonPath(resumeLesson.value), label: t('lessons.resume', { lesson: lessonName(resumeLesson.value) }) }
  // Named like Resume, so the link says where it goes ("Start: ก gɔɔ gài"), for screen readers and search engines.
  if (firstToDo.value) return { to: lessonPath(firstToDo.value), label: t(progress.data.lessons[lessons.value[0]!.id] ? 'lessons.continueLesson' : 'lessons.startLesson', { lesson: lessonName(firstToDo.value) }) }
  // When only set practice is left, its own button below becomes the main one.
  return null
})
// The lesson to do next in this set: one left part-way, else the first not done. Highlighted in the list.
const currentLessonId = computed(() => resumeLesson.value?.id ?? firstToDo.value?.id ?? null)
const best = computed(() => bestResult(progress.data.results, unit.value.id))
const practiceOpen = computed(() => progress.data.openPractice?.unitId === unit.value.id)
</script>

<template>
  <article class="page unit">
    <header>
      <h1>{{ unitName(unit) }}</h1>
      <p class="lede">{{ unitTopic(unit) }}</p>
    </header>

    <ul v-if="letters.length || vowels.length" class="unit__items">
      <li v-for="l in letters" :key="l.id">
        <NuxtLink :to="localePath(`/explore/letters/${slugOf(l.id)}`)" class="unit__item">
          <ThaiText class="unit__glyph">{{ l.char }}</ThaiText><span>{{ l.nameRoman }}</span>
        </NuxtLink>
      </li>
      <li v-for="v in vowels" :key="v.id">
        <NuxtLink :to="localePath(`/explore/vowels/${slugOf(v.id)}`)" class="unit__item">
          <ThaiText class="unit__glyph">{{ v.form }}</ThaiText><span>{{ v.roman }}</span>
        </NuxtLink>
      </li>
    </ul>

    <!-- Progress lives in the browser and loads after the app starts. Until then the store holds empty progress,
         a first visit's, so the prerendered page shows the lessons as a new learner sees them, and only the
         markers (Next up, Done) and the button change for a returning learner. It waited for progress before
         Stage 6.2, which made the list the page's last thing to appear (LCP 3.1 s on a phone). -->
    <section class="unit__progress" :aria-busy="!loaded">
      <p v-if="primary" class="unit__primary">
        <NuxtLink :to="primary.to" class="btn btn--primary">{{ primary.label }}</NuxtLink>
      </p>
      <h2>{{ t('lessons.lessonsHeading') }}</h2>
      <ol class="unit__lessons">
        <li v-for="(l, i) in lessons" :key="l.id">
          <NuxtLink
            :to="lessonPath(l)"
            class="unit__lesson"
            :class="{ 'unit__lesson--current': l.id === currentLessonId }"
            :aria-current="l.id === currentLessonId ? 'step' : undefined"
          >
            <span class="unit__num">{{ i + 1 }}</span>
            <span class="unit__name">{{ lessonName(l) }}</span>
            <span v-if="open?.lessonId === l.id" class="unit__state">{{ t('lessons.resumeShort') }}</span>
            <span v-else-if="l.id === currentLessonId" class="unit__state">{{ t('lessons.nextUp') }}</span>
            <span v-else-if="progress.data.lessons[l.id]" class="unit__done"><span aria-hidden="true">✓</span> {{ t('lessons.done') }}</span>
          </NuxtLink>
        </li>
      </ol>
      <template v-if="graded">
        <h2>{{ t('lessons.setPractice') }}</h2>
        <p>{{ t('lessons.setPracticeHelp') }}</p>
        <p class="unit__actions">
          <NuxtLink :to="localePath(`/lessons/${unit.id}/practice`)" class="btn" :class="{ 'btn--primary': status === 'practice' && !primary }">
            {{ practiceOpen ? t('lessons.resumePractice') : best ? t('lessons.practiseAgain') : t('lessons.startPractice') }}
          </NuxtLink>
          <NuxtLink v-if="best" :to="localePath(`/lessons/${unit.id}/results`)" class="btn">{{ t('lessons.seeResults', { grade: best.grade }) }}</NuxtLink>
        </p>
      </template>
    </section>
  </article>
</template>

<style scoped lang="scss">
.unit {
  h2 {
    margin: 0;
  }

  &__items {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    @include surface;
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    padding: $space-1 $space-3;
    color: var(--ink);
    text-decoration: none;

    &:hover {
      border-color: var(--accent);
    }
  }

  &__glyph {
    font-size: $text-lg;
    font-weight: 700;
  }

  &__progress {
    display: grid;
    gap: $space-3;
    min-height: 20rem;
  }

  &__primary,
  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
    margin: 0;
  }

  &__lessons {
    display: grid;
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__lesson {
    @include surface;
    display: flex;
    align-items: center;
    gap: $space-3;
    min-height: 48px;
    padding: $space-2 $space-3;
    color: var(--ink);
    text-decoration: none;

    &:hover {
      border-color: var(--accent);
    }
  }

  // The lesson to do next: a thick accent border and "Next up" or "Resume" (never colour alone).
  // (border colour plus an inner ring: 3px without moving the text)
  &__lesson--current {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }

  &__num {
    display: inline-grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: var(--bg);
    font-weight: 700;
  }

  &__name {
    flex: 1;
    font-weight: 600;
  }

  &__done {
    color: var(--good);
    font-weight: 700;
  }

  &__state {
    color: var(--accent);
    font-weight: 700;
  }
}
</style>
