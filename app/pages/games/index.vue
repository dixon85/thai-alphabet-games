<script setup lang="ts">
import { catalogue } from '~/utils/catalogue'

definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games' }] })

const { t } = useI18n()
usePageSeo({ titleKey: 'gamesPage.title', descriptionKey: 'gamesPage.description' })
</script>

<template>
  <div class="page games-index">
    <h1>{{ t('gamesPage.heading') }}</h1>
    <p class="lede">{{ t('games.lede') }}</p>
    <ul class="cards">
      <li v-for="entry in catalogue" :key="entry.key">
        <GameCard :entry="entry" heading-tag="h2" />
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
  gap: $space-4;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
  }
}
</style>
