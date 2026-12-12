<script setup lang="ts">
import type { Unit } from '#shared/types/content'
import { lessonsOf, units } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import { bestResult, unitStatus } from '~/utils/lessonPlan'

// Every unit on the path, in order. Names and topics are in the prerendered page (for search engines); the
// learner's status for each appears once progress has loaded.
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const state = usePathState()
const { unitName, unitTopic } = usePathNames()
const next = useNextStep()

// The unit holding the next step is highlighted (accent border, "Next up", aria-current), and within its
// topic the next letter, vowel or concept is bold and underlined.
const currentUnitId = computed(() => (progress.loaded && next.value ? (next.value.kind === 'lesson' ? next.value.lesson.unitId : next.value.unitId) : null))
const nextItem = computed(() => (next.value?.kind === 'lesson' ? next.value.lesson.item : null))

/**
 * A unit's topic as parts, so the next item can be marked. Letters and vowels are listed in the order they're
 * taught (a set's long vowel comes second: lessonsOf), so the next item is near the start of the line.
 */
function topicParts(unit: Unit): { id: string, text: string, thai: boolean }[] {
  if (unit.kind === 'set' || unit.kind === 'vowelSet') {
    return lessonsOf(unit).map(l => ({
      id: l.item,
      text: l.kind === 'letter' ? letterById.get(l.item)!.char : vowelById.get(l.item)!.form,
      thai: true,
    }))
  }
  if (unit.kind === 'concept') return unit.concepts.map(id => ({ id, text: t(`content.concept.${id}.title`), thai: false }))
  return [{ id: '', text: unitTopic(unit), thai: false }]
}

const rows = computed(() => units.map((unit) => {
  if (!progress.loaded) return { unit, status: null, grade: null, current: false }
  const status = unitStatus(unit, state.value)
  return { unit, status, grade: bestResult(state.value.results, unit.id)?.grade ?? null, current: unit.id === currentUnitId.value }
}))
</script>

<template>
  <ol class="units">
    <li v-for="r in rows" :key="r.unit.id">
      <NuxtLink
        :to="localePath(`/lessons/${r.unit.id}`)"
        class="units__row"
        :class="[r.status && `units__row--${r.status}`, { 'units__row--current': r.current }]"
        :aria-current="r.current ? 'step' : undefined"
      >
        <span class="units__name">{{ unitName(r.unit) }}</span>
        <span class="units__topic">
          <template v-for="(p, i) in topicParts(r.unit)" :key="p.id || i">
            <template v-if="i > 0">{{ r.unit.kind === 'concept' ? ', ' : ' ' }}</template>
            <ThaiText v-if="p.thai" :class="{ units__next: r.current && p.id === nextItem }">{{ p.text }}</ThaiText>
            <span v-else :class="{ units__next: r.current && p.id === nextItem }">{{ p.text }}</span>
          </template>
        </span>
        <span class="units__status">
          <template v-if="r.current">{{ r.status === 'practice' ? t('lessons.practiceNext') : t('lessons.nextUp') }}</template>
          <template v-else-if="r.grade">{{ t('lessons.grade', { grade: r.grade }) }}</template>
          <template v-else-if="r.status && r.status !== 'notStarted'">{{ t(`lessons.status.${r.status}`) }}</template>
        </span>
      </NuxtLink>
    </li>
  </ol>
</template>

<style scoped lang="scss">
.units {
  display: grid;
  gap: $space-2;
  margin: 0;
  padding: 0;
  list-style: none;

  &__row {
    @include surface;
    display: grid;
    grid-template-columns: 9rem minmax(0, 1fr) auto;
    align-items: center;
    gap: $space-1 $space-3;
    min-height: 52px;
    padding: $space-2 $space-4;
    color: var(--ink);
    text-decoration: none;

    &:hover {
      border-color: var(--accent);
    }

    @include below(560px) {
      grid-template-columns: minmax(0, 1fr) auto;

      .units__topic {
        grid-column: 1 / -1;
        grid-row: 2;
      }
    }

    &--done .units__status { color: var(--good); }

    // The unit with the next step: a thick accent border and "Next up" (never colour alone).
    // (border colour plus an inner ring makes 3px without moving the text, unlike a thicker border.)
    &--current {
      border-color: var(--accent);
      box-shadow: inset 0 0 0 2px var(--accent);

      .units__status { color: var(--accent); }
    }
    &--inProgress .units__status,
    &--practice .units__status { color: var(--accent); }
  }

  &__name {
    font-weight: 700;
  }

  // Up to two lines, then "…". Every unit's topic fits in two lines at 320px (tests/e2e/lessons.spec.ts), so
  // the cut is only a safety net for a longer translation.
  &__topic {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    color: var(--muted);
  }

  &__next {
    color: var(--ink);
    font-weight: 800;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }

  &__status {
    font-weight: 700;
    text-align: end;
    white-space: nowrap;
  }
}
</style>
