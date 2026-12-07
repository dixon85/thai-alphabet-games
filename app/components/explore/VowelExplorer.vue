<script setup lang="ts">
import { isWeak } from '#shared/utils/mastery'
import type { VowelLength, VowelPosition } from '#shared/types/content'
import { vowels, vowelById } from '#content/vowels'
import { slugOf } from '~/utils/slugs'

// The Vowel Explorer: filters for length and position, the selected vowel's card, and a grid of every vowel.
const props = defineProps<{ selectedId?: string }>()

const { t } = useI18n()
const detail = ref<HTMLElement | null>(null)
const localePath = useLocalePath()

// The filters live in the address so they carry through to each vowel and back.
const { values, queryString } = useQueryFilters({
  length: { default: 'any', allowed: ['any', 'short', 'long'] },
  position: { default: 'any', allowed: ['any', 'before', 'after', 'above', 'below'] },
})
const length = computed({ get: () => values.length as 'any' | VowelLength, set: v => (values.length = v) })
const position = computed({ get: () => values.position as 'any' | VowelPosition, set: v => (values.position = v) })

const lengthOptions = computed(() => [
  { value: 'any' as const, label: t('explore.vowels.anyLength') },
  { value: 'short' as const, label: t('content.length.short') },
  { value: 'long' as const, label: t('content.length.long') },
])
const positionOptions = computed(() => [
  { value: 'any' as const, label: t('explore.vowels.anyPosition') },
  ...(['before', 'after', 'above', 'below'] as const).map(p => ({ value: p, label: t(`content.position.${p}`) })),
])

const shown = computed(() => vowels.filter(v =>
  (length.value === 'any' || v.length === length.value)
  && (position.value === 'any' || v.position.includes(position.value)),
))

const selected = computed(() => (props.selectedId ? vowelById.get(props.selectedId) : undefined))
// Previous / next and "3 of 8" move within the filtered vowels, falling back to all of them
// if the vowel isn't in the filter (an old link).
const sequence = computed(() => (shown.value.some(v => v.id === props.selectedId) ? shown.value : vowels))
const index = computed(() => sequence.value.findIndex(v => v.id === props.selectedId))
const previous = computed(() => (index.value > 0 ? sequence.value[index.value - 1] : undefined))
const next = computed(() => (index.value >= 0 && index.value < sequence.value.length - 1 ? sequence.value[index.value + 1] : undefined))
const inFilter = computed(() => sequence.value === shown.value && (length.value !== 'any' || position.value !== 'any'))
const filterName = computed(() => {
  const len = length.value === 'any' ? '' : t(`explore.vowels.lengthName.${length.value}`)
  const pos = position.value === 'any' ? '' : t(`explore.vowels.positionName.${position.value}`)
  const name = t('explore.vowels.filterName', { length: len, position: pos }).replace(/\s+/g, ' ').trim()
  return name.charAt(0).toUpperCase() + name.slice(1)
})
const position_ = computed(() => t('explore.position', { n: index.value + 1, total: sequence.value.length }))
const positionLabel = computed(() => (inFilter.value
  ? t('explore.vowels.positionFiltered', { n: index.value + 1, total: sequence.value.length, filter: filterName.value })
  : t('explore.vowels.positionAll', { n: index.value + 1, total: sequence.value.length })))
const backLabel = computed(() => (inFilter.value ? t('explore.vowels.backFiltered', { filter: filterName.value }) : t('explore.vowels.backAll')))
const link = (id: string) => `/explore/vowels/${slugOf(id)}${inFilter.value ? queryString.value : ''}`

// A dot on letters the learner gets wrong more often than not lately (after progress loads; no layout shift).
// Learned letters only: one met in a typing drill before its lesson isn't "weak", just not taught yet.
const progressStore = useProgressStore()
const learned = useLearned()
const weak = (id: string) => progressStore.loaded && learned.value.has(id) && isWeak(progressStore.data.mastery[id])
</script>

<template>
  <div class="explorer" :class="{ 'explorer--detail': selected }">
    <div v-if="selected" ref="detail" class="explorer__detail">
      <!-- Below 1000px the grid steps aside on vowel pages; this leads back to it, filters kept. -->
      <!-- One row: back to the grid (below 1000px) and where you are, e.g. "17 of 44". -->
      <div class="explorer__top">
        <NuxtLink :to="localePath(`/explore/vowels${inFilter ? queryString : ''}`)" class="explorer__back">
          <span aria-hidden="true">←</span> {{ backLabel }}
        </NuxtLink>
        <p class="explorer__position">
          <span aria-hidden="true">{{ position_ }}</span>
          <span class="visually-hidden">{{ positionLabel }}</span>
        </p>
      </div>
      <VowelCard :vowel="selected" heading-tag="h1" />
      <ExplorerPager
        :previous="previous && { to: link(previous.id), glyph: previous.form, label: t('explore.vowels.previous', { form: previous.form }) }"
        :next="next && { to: link(next.id), glyph: next.form, label: t('explore.vowels.next', { form: next.form }) }"
        :nav-label="t('explore.vowels.gridLabel')"
        :no-previous="t('explore.vowels.noPrevious')"
        :swipe-area="detail"
        :no-next="t('explore.vowels.noNext')"
      />
    </div>

    <section class="explorer__browse" :aria-labelledby="selected ? 'all-vowels' : undefined">
      <h2 v-if="selected" id="all-vowels" class="explorer__browse-heading">{{ t('explore.vowels.gridLabel') }}</h2>
      <ChipGroup v-model="length" :label="t('explore.vowels.lengthLabel')" :options="lengthOptions" />
      <ChipGroup v-model="position" :label="t('explore.vowels.positionLabel')" :options="positionOptions" />
      <ul class="grid">
        <li v-for="v in shown" :key="v.id">
          <NuxtLink
            :to="localePath(`/explore/vowels/${slugOf(v.id)}${queryString}`)"
            class="tile"
            :class="`tile--${v.length}`"
            :aria-current="v.id === selectedId ? 'page' : undefined"
          >
            <span v-if="weak(v.id)" class="tile__weak"><span class="visually-hidden">{{ t('explore.needsPractice') }}</span></span>
            <ThaiText class="tile__glyph">{{ v.form }}</ThaiText>
            <span class="tile__name">{{ v.roman }} · {{ t(`content.length.${v.length}`) }}</span>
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
  grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
  gap: $space-2;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: $space-2 $space-1;
  border: 1px solid var(--line);
  border-radius: $radius-control;
  background: var(--surface);
  color: var(--ink);
  text-decoration: none;

  // Long vowels get a solid underline, short ones dashed: length is shown in words too.
  &--long { border-bottom: 5px solid var(--accent); }
  // "Needs practice": a dot in the top-left corner.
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

  &--short { border-bottom: 5px dashed var(--accent); }

  &:hover {
    border-color: var(--accent);
  }

  &[aria-current='page'] {
    outline: 3px solid var(--accent);
    outline-offset: 1px;
  }

  &__glyph {
    font-size: $text-2xl;
    font-weight: 600;
    line-height: 1.4;
  }

  &__name {
    font-size: 0.8rem;
    color: var(--muted);
  }
}
</style>
