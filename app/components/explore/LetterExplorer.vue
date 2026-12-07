<script setup lang="ts">
import { isWeak } from '#shared/utils/mastery'
import type { ConsonantClass } from '#shared/types/content'
import { letters, letterById } from '#content/letters'
import { slugOf } from '~/utils/slugs'

// The Letter Explorer: class filter, the selected letter's card, and a grid of every letter.
// Each tile links to that letter's own page, which is also what search engines index.
const props = defineProps<{ selectedId?: string }>()

const { t } = useI18n()
const detail = ref<HTMLElement | null>(null)
const localePath = useLocalePath()

type Filter = 'all' | ConsonantClass
// The class filter lives in the address so it carries through to each letter and back.
const { values, queryString } = useQueryFilters({ class: { default: 'all', allowed: ['all', 'mid', 'high', 'low'] } })
const filter = computed({ get: () => values.class as Filter, set: (v: Filter) => (values.class = v) })
const filters = computed(() => [
  { value: 'all' as const, label: t('explore.letters.all') },
  { value: 'mid' as const, label: t('explore.letters.mid') },
  { value: 'high' as const, label: t('explore.letters.high') },
  { value: 'low' as const, label: t('explore.letters.low') },
])

const shown = computed(() => letters.filter(l => filter.value === 'all' || l.class === filter.value))
const selected = computed(() => (props.selectedId ? letterById.get(props.selectedId) : undefined))

// Previous / next and "3 of 9" move within the filtered letters. If the letter isn't in the filter
// (an old link), they fall back to all 44.
const sequence = computed(() => (shown.value.some(l => l.id === props.selectedId) ? shown.value : letters))
const index = computed(() => sequence.value.findIndex(l => l.id === props.selectedId))
const previous = computed(() => (index.value > 0 ? sequence.value[index.value - 1] : undefined))
const next = computed(() => (index.value >= 0 && index.value < sequence.value.length - 1 ? sequence.value[index.value + 1] : undefined))
const inFilter = computed(() => sequence.value === shown.value && filter.value !== 'all')
const position = computed(() => t('explore.position', { n: index.value + 1, total: sequence.value.length }))
const positionLabel = computed(() => t(inFilter.value ? 'explore.letters.positionClass' : 'explore.letters.positionAll', {
  n: index.value + 1, total: sequence.value.length, class: t(`content.class.${filter.value === 'all' ? 'mid' : filter.value}`).toLowerCase(),
}))
const backLabel = computed(() => (inFilter.value ? t(`explore.letters.back.${filter.value}`) : t('explore.letters.back.all')))
const link = (id: string) => `/explore/letters/${slugOf(id)}${inFilter.value ? queryString.value : ''}`

const shapes: Record<ConsonantClass, string> = { mid: '●', high: '▲', low: '▼' }

// A dot on letters the learner gets wrong more often than not lately (after progress loads; no layout shift).
// Learned letters only: one met in a typing drill before its lesson isn't "weak", just not taught yet.
const progressStore = useProgressStore()
const learned = useLearned()
const weak = (id: string) => progressStore.loaded && learned.value.has(id) && isWeak(progressStore.data.mastery[id])
</script>

<template>
  <div class="explorer" :class="{ 'explorer--detail': selected }">
    <div v-if="selected" ref="detail" class="explorer__detail">
      <!-- Below 1000px the grid steps aside on letter pages; this leads back to it, filter kept. -->
      <!-- One row: back to the grid (below 1000px) and where you are, e.g. "17 of 44". -->
      <div class="explorer__top">
        <NuxtLink :to="localePath(`/explore/letters${inFilter ? queryString : ''}`)" class="explorer__back">
          <span aria-hidden="true">←</span> {{ backLabel }}
        </NuxtLink>
        <p class="explorer__position">
          <span aria-hidden="true">{{ position }}</span>
          <span class="visually-hidden">{{ positionLabel }}</span>
        </p>
      </div>
      <LetterCard :letter="selected" heading-tag="h1" />
      <ExplorerPager
        :previous="previous && { to: link(previous.id), glyph: previous.char, label: t('explore.letters.previous', { name: previous.nameRoman }) }"
        :next="next && { to: link(next.id), glyph: next.char, label: t('explore.letters.next', { name: next.nameRoman }) }"
        :nav-label="t('explore.letters.gridLabel')"
        :no-previous="t('explore.letters.noPrevious')"
        :swipe-area="detail"
        :no-next="t('explore.letters.noNext')"
      />
    </div>

    <section class="explorer__browse" :aria-labelledby="selected ? 'all-letters' : undefined">
      <h2 v-if="selected" id="all-letters" class="explorer__browse-heading">{{ t('explore.letters.gridLabel') }}</h2>
      <ChipGroup v-model="filter" :label="t('explore.letters.filterLabel')" :options="filters" />
      <ul class="grid">
        <li v-for="l in shown" :key="l.id">
          <NuxtLink
            :to="localePath(`/explore/letters/${slugOf(l.id)}${queryString}`)"
            class="tile"
            :class="[`tile--${l.class}`, { 'tile--old': l.obsolete }]"
            :aria-current="l.id === selectedId ? 'page' : undefined"
          >
            <span v-if="weak(l.id)" class="tile__weak"><span class="visually-hidden">{{ t('explore.needsPractice') }}</span></span>
            <ThaiText class="tile__glyph">{{ l.char }}</ThaiText>
            <span class="tile__name">{{ l.nameRoman }}</span>
            <span class="tile__class">
              <span aria-hidden="true">{{ shapes[l.class] }}</span>
              <span class="visually-hidden">{{ t(`content.class.${l.class}`) }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped lang="scss">
.explorer {
  display: grid;
  gap: $space-6;

  &--detail {
    @include from(1000px) {
      grid-template-columns: minmax(22rem, 2fr) 3fr;
      align-items: start;
    }
  }

  // Below 1000px the card stands alone, capped so it doesn't stretch across a tablet.
  &__detail {
    display: grid;
    gap: $space-3;
    width: 100%;
    max-width: 35rem;
    margin-inline: auto;

    @include from(1000px) {
      position: sticky;
      top: calc(var(--header-h) + #{$space-4});
      max-width: none;
    }
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $space-3;
    min-height: 44px;

    // The grid sits beside the card on wide screens, so only the count is needed.
    @include from(1000px) {
      justify-content: flex-end;
    }
  }

  &__position {
    margin: 0;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  // Pulls the page up a little on letter and vowel pages, where every pixel counts on a phone.
  &--detail {
    @include below(1000px) {
      margin-top: -$space-3;
    }
  }

  &__back {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    font-weight: 600;

    @include from(1000px) {
      display: none;
    }
  }


  &__browse {
    display: grid;
    gap: $space-4;
    align-content: start;
  }

  // On a letter or vowel page below 1000px, the grid is reached through the back link instead.
  &--detail &__browse {
    @include below(1000px) {
      display: none;
    }
  }

  &__browse-heading {
    font-size: $text-lg;
    margin: 0;
  }
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
  gap: $space-2;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile {
  position: relative;

  // "Needs practice": a dot in the top-left corner (the class shape uses the top-right).
  &__weak {
    position: absolute;
    top: 6px;
    left: 6px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--surface);
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }

  display: flex;
  flex-direction: column;
  align-items: center;
  padding: $space-2 $space-1;
  border: 1px solid var(--line);
  border-bottom: 5px solid var(--c);
  border-radius: $radius-control;
  background: var(--surface);
  color: var(--ink);
  text-decoration: none;

  &--mid { --c: var(--mid); }
  &--high { --c: var(--high); }
  &--low { --c: var(--low); }

  &:hover {
    border-color: var(--c);
  }

  &[aria-current='page'] {
    outline: 3px solid var(--c);
    outline-offset: 1px;
  }

  &__glyph {
    font-size: $text-2xl;
    font-weight: 600;
    line-height: 1.3;
  }

  &__name {
    font-size: 0.8rem;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

  &__class {
    position: absolute;
    top: 2px;
    right: 6px;
    font-size: 0.7rem;
    color: var(--c);
  }
}
</style>
