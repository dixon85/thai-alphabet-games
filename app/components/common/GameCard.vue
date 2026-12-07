<script setup lang="ts">
import type { CatalogueEntry } from '~/utils/catalogue'
import { LEVELS_HARDEST_FIRST } from '~/utils/difficulty'
import { typingLessons } from '~/utils/typing'

// A link card to a game or explorer, with the learner's best freestyle score once it has loaded.
const props = withDefaults(defineProps<{ entry: CatalogueEntry, headingTag?: 'h2' | 'h3' }>(), { headingTag: 'h3' })
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
// Typing games keep bests for typing and for tapping; the card shows the one for how this device is used.
const likely = useLikelyInput()

// The best at the hardest level played (the furthest lesson, then the hardest level, for Typing Dojo).
const best = computed(() => {
  const game = props.entry.game
  if (!game || !progress.loaded) return null
  const input = t(`inputMethod.${likely.value}`)
  if (game === 'typing-dojo') {
    const levels = [...typingLessons].reverse().flatMap(l => LEVELS_HARDEST_FIRST.map(d => `${l.id}/${d}`))
    const found = progress.hardestBest(game, levels, likely.value)
    if (!found) return null
    const [lesson, level] = found.level.split('/')
    const label = t('typingDojo.bestLabel', { lesson: t(`typingDojo.lessons.${lesson}`), level: t(`difficulty.${level}`), input })
    return t('gameCard.bestWpmAt', { value: found.value, level: label })
  }
  const typing = game === 'letter-rain'
  const found = progress.hardestBest(game, LEVELS_HARDEST_FIRST, typing ? likely.value : undefined)
  if (!found) return null
  const level = typing ? t('gameUi.levelInput', { level: t(`difficulty.${found.level}`), input }) : t(`difficulty.${found.level}`)
  return game === 'memory' ? t('gameCard.bestMovesAt', { value: found.value, level }) : t('gameCard.bestAt', { value: found.value, level })
})
</script>

<template>
  <article class="game-card" :class="{ 'game-card--soon': !entry.path }">
    <ThaiText class="game-card__glyph" aria-hidden="true">{{ entry.glyph }}</ThaiText>
    <component :is="headingTag" class="game-card__name">
      <NuxtLink v-if="entry.path" :to="localePath(entry.path)" class="game-card__link">{{ t(`games.${entry.key}.name`) }}</NuxtLink>
      <template v-else>{{ t(`games.${entry.key}.name`) }}</template>
    </component>
    <p class="game-card__task">{{ t(`games.${entry.key}.task`) }}</p>
    <p v-if="!entry.path" class="game-card__meta">{{ t('common.comingSoon') }}</p>
    <p v-else-if="best" class="game-card__meta">{{ best }}</p>
  </article>
</template>

<style scoped lang="scss">
.game-card {
  @include surface;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-4;

  &:has(.game-card__link:hover) {
    border-color: var(--accent);
  }

  &:has(.game-card__link:focus-visible) {
    @include focus-ring;
  }

  &__glyph {
    font-size: $text-2xl;
    font-weight: 700;
    color: var(--accent);
    line-height: 1.3;
  }

  &__name {
    margin: 0;
    font-size: $text-lg;
  }

  // The whole card is clickable, but only the heading is the link (one tab stop, a clear name).
  &__link {
    color: var(--ink);
    text-decoration: none;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
    }

    &:focus-visible {
      outline: none;
    }
  }

  &__task {
    margin: 0;
    color: var(--muted);
  }

  &__meta {
    margin: auto 0 0;
    font-size: $text-sm;
    font-weight: 700;
    color: var(--muted);
  }

  &--soon &__glyph {
    color: var(--muted);
  }
}
</style>
