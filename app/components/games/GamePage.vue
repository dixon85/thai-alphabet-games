<script setup lang="ts">
// The freestyle page around a game: heading, introduction, SEO and structured data.
const props = defineProps<{
  /** Catalogue key, e.g. 'soundQuiz' (i18n `games.<key>.*`). */
  gameKey: string
}>()

const { t, tm, rt } = useI18n()
// While a board is on screen only the game shows: the introduction hides and the h1 becomes screen-reader only
// (the game bar shows the name). Everything stays in the page for search engines.
const playing = usePlaying()
// The full instructions stay on the page below the game (for reading first, and for search engines).
const howToPlay = computed(() => ((tm(`games.${props.gameKey}.howToPlay`) as unknown[]) ?? []).map(s => rt(s as Parameters<typeof rt>[0])))
// What the keyboard does in this game, shown where a keyboard is likely (Stage 6.4: not on a phone):
// howToPlayKeys are shortcuts (number keys, R: off with Settings → Keyboard shortcuts), howToPlayKeysAlways
// keys that always work (Esc, Tab and Enter).
// tm() gives back the key itself for a message that doesn't exist: most games have no keyboard lines.
const lines = (key: string) => {
  const found = tm(key) as unknown
  return Array.isArray(found) ? found.map(s => rt(s as Parameters<typeof rt>[0])) : []
}
const howToPlayKeys = computed(() => [
  ...lines(`games.${props.gameKey}.howToPlayKeys`).map(text => ({ text, shortcut: true })),
  ...lines(`games.${props.gameKey}.howToPlayKeysAlways`).map(text => ({ text, shortcut: false })),
])
usePageSeo({ titleKey: `games.${props.gameKey}.title`, descriptionKey: `games.${props.gameKey}.description` })
useLearningResourceLd(() => t(`games.${props.gameKey}.name`), () => t(`games.${props.gameKey}.description`))
</script>

<template>
  <div class="game-page">
    <header :class="{ 'visually-hidden': playing }">
      <h1>{{ t(`games.${gameKey}.name`) }}</h1>
      <p class="lede">{{ t(`games.${gameKey}.lede`) }}</p>
    </header>
    <slot />
    <!-- On the start screen only; hidden (not removed) while playing so it stays in the page. -->
    <details v-if="howToPlay.length" v-show="!playing" class="how">
      <summary><h2 class="how__title">{{ t('gameUi.howToPlay') }}</h2></summary>
      <ul>
        <li v-for="(line, i) in howToPlay" :key="i">{{ line }}</li>
        <KeysOnly v-for="(line, i) in howToPlayKeys" :key="`keys-${i}`" as="li" :shortcut="line.shortcut">{{ line.text }}</KeysOnly>
      </ul>
    </details>
  </div>
</template>

<style scoped lang="scss">
.how {
  @include surface;
  padding: $space-2 $space-4;

  summary {
    display: flex;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    cursor: pointer;
  }

  &__title {
    display: inline;
    margin: 0;
    font-size: $text-lg;
  }

  ul {
    display: grid;
    gap: $space-2;
    margin-block: $space-2;
  }
}

.game-page {
  display: grid;
  gap: $space-4;

  > * {
    min-width: 0;
  }
}
</style>
