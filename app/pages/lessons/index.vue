<script setup lang="ts">
// The learning path: how to start (or what's next), then every unit with its status.
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.lessons' }] })
usePageSeo({ titleKey: 'lessons.title', descriptionKey: 'lessons.description' })
const { t } = useI18n()
</script>

<template>
  <div class="page path">
    <header>
      <h1>{{ t('lessons.heading') }}</h1>
      <p class="lede">{{ t('lessons.lede') }}</p>
    </header>
    <SaveCard reason="safariAway" />
    <PathStart />
    <section aria-labelledby="units-heading" class="path__units">
      <h2 id="units-heading">{{ t('lessons.unitsHeading') }}</h2>
      <UnitList />
    </section>
  </div>
</template>

<style scoped lang="scss">
.path {
  h2 {
    margin: 0;
  }

  &__units {
    display: grid;
    gap: $space-3;
  }
}
</style>
