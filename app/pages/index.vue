<script setup lang="ts">
import { letters } from '#content/letters'
import { catalogue } from '~/utils/catalogue'

const { t } = useI18n()

usePageSeo({ titleKey: 'home.title', descriptionKey: 'home.description' })

const config = useRuntimeConfig()
useHead({
  script: [
    {
      key: 'website-ld',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        'name': t('site.name'),
        'url': config.public.siteUrl,
        'inLanguage': 'en',
      }),
    },
  ],
})

// A preview of the alphabet beside the hero.
const preview = letters.slice(0, 12)
</script>

<template>
  <div class="home">
    <section class="hero" aria-labelledby="hero-heading">
      <div>
        <h1 id="hero-heading">{{ t('home.heading') }}</h1>
        <p class="lede">{{ t('home.lede') }}</p>
        <HomeHero />
        <SaveCard reason="safariAway" class="home__save" />
      </div>
      <ul class="hero__letters" aria-hidden="true">
        <li v-for="l in preview" :key="l.id" :class="`cls-${l.class}`">
          <ThaiText>{{ l.char }}</ThaiText>
        </li>
      </ul>
    </section>

    <!-- A slim banner between the hero and the games, once the learner has done a lesson (InstallButton). -->
    <InstallButton variant="card" />

    <section aria-labelledby="games-heading">
      <h2 id="games-heading">{{ t('games.heading') }}</h2>
      <p>{{ t('games.lede') }}</p>
      <ul class="cards">
        <li v-for="entry in catalogue" :key="entry.key">
          <GameCard :entry="entry" />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped lang="scss">
.home {
  display: grid;
  gap: $space-7;
}

.home__save {
  margin-top: $space-4;
}

.hero {
  display: grid;
  gap: $space-6;
  align-items: center;
  padding-block: $space-5 0;

  @include from($breakpoint-md) {
    grid-template-columns: 3fr 2fr;
  }

  &__letters {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      @include surface;
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      font-size: $text-2xl;
      font-weight: 700;
      border-bottom-width: 4px;
    }

    .cls-mid { border-bottom-color: var(--mid); }
    .cls-high { border-bottom-color: var(--high); }
    .cls-low { border-bottom-color: var(--low); }
  }
}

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
