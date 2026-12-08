<script setup lang="ts">
import type { LessonRef } from '#shared/types/content'
import { countLessonsDone, isGradedUnit, lessonsOf, unitById } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import { lessonsToday } from '~/utils/lessonPlan'

// The end of a lesson: how it went, and one recommended next step.
// - The new letter scored under 70%: Practise it again (a minute), with Next lesson beside it.
// - Three or more lessons today: a break is suggested (letters stick better), with Next lesson anyway.
// - Otherwise: the next lesson (or the set practice), with Back to the set.
const props = defineProps<{ lesson: LessonRef, accuracy: number, newItemAccuracy: number }>()
const emit = defineEmits<{ practise: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const { unitName, stepPath } = usePathNames()
const next = useNextStep()

const PRACTISE_BELOW = 0.7
const unit = unitById.get(props.lesson.unitId)!
const item = letterById.get(props.lesson.item)?.char ?? vowelById.get(props.lesson.item)?.form
const needsPractice = computed(() => !!item && props.newItemAccuracy < PRACTISE_BELOW)
const today = computed(() => lessonsToday(progress.data.lessons, Date.now()))
const tired = computed(() => today.value >= 3)
const nextLabel = computed(() => {
  const n = next.value
  if (!n) return t('lessons.allDone')
  return n.kind === 'practice' ? t('lessons.setPractice') : t('lesson.nextLesson')
})
const nextTo = computed(() => (next.value ? stepPath(next.value) : localePath('/lessons')))
// Save reminders: at the end of a concept unit (a set's come on its results page), and in Safari on iPhone and
// iPad after the very first lesson.
const unitEnd = !isGradedUnit(unit) && lessonsOf(unit).at(-1)?.id === props.lesson.id
const firstLesson = computed(() => countLessonsDone(progress.data.lessons) === 1)
const heading = ref<HTMLElement | null>(null)

// The backup file (Chrome and Edge on computers) is updated after every lesson, without asking. If Chrome wants
// permission again (after a restart), nothing is asked here: the save card at the end of the set asks once.
const file = useProgressFile()
const backedUp = ref(false)
onMounted(async () => {
  heading.value?.focus()
  if (!unitEnd) backedUp.value = (await file.autoBackup()) === 'written'
})
</script>

<template>
  <div class="complete">
    <h2 ref="heading" tabindex="-1" class="complete__title">{{ t('lesson.completeTitle') }}</h2>
    <p class="complete__score">{{ t('lesson.accuracy', { percent: Math.round(accuracy * 100) }) }}</p>
    <p v-if="needsPractice" class="complete__note">{{ t('lesson.practiseNote', { item }) }}</p>
    <p v-else-if="tired" class="complete__note">{{ t('lesson.breakNote', { n: today }) }}</p>

    <p class="complete__actions">
      <template v-if="needsPractice">
        <button type="button" class="btn btn--primary" @click="emit('practise')">{{ t('lesson.practiseAgain', { item }) }}</button>
        <NuxtLink :to="nextTo" class="btn">{{ nextLabel }}</NuxtLink>
      </template>
      <template v-else-if="tired">
        <NuxtLink :to="localePath('/lessons/review')" class="btn btn--primary">{{ t('lesson.practise') }}</NuxtLink>
        <NuxtLink :to="localePath('/lessons')" class="btn">{{ t('lesson.doneToday') }}</NuxtLink>
        <NuxtLink :to="nextTo" class="btn btn--link">{{ t('lesson.nextAnyway') }}</NuxtLink>
      </template>
      <template v-else>
        <NuxtLink :to="nextTo" class="btn btn--primary">{{ nextLabel }}</NuxtLink>
        <NuxtLink :to="localePath(`/lessons/${unit.id}`)" class="btn">{{ t('lesson.backTo', { unit: unitName(unit) }) }}</NuxtLink>
      </template>
    </p>
    <p v-if="backedUp" class="complete__backup"><span aria-hidden="true">✓</span> {{ t('progressFile.backupUpdated') }}</p>
    <SaveCard v-if="unitEnd" reason="unit" />
    <SaveCard v-else-if="firstLesson" reason="safariFirst" />
  </div>
</template>

<style scoped lang="scss">
.complete__backup {
  margin: 0;
  color: var(--muted);
  font-size: $text-sm;
}

.complete {
  display: grid;
  justify-items: center;
  gap: $space-3;
  text-align: center;

  &__title {
    margin: 0;
    font-size: $text-2xl;

    &:focus {
      outline: none;
    }
  }

  &__score {
    margin: 0;
    font-size: $text-lg;
    font-weight: 700;
  }

  &__note {
    margin: 0;
    color: var(--muted);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
    margin: $space-2 0 0;
  }
}
</style>
