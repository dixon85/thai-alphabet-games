<script setup lang="ts">
import type { ProgressData } from '~/stores/progress'

// The top of /lessons. A new learner chooses how to start (lesson 1, or the optional check of what they
// know) and says whether they can touch-type; a returning learner gets the recommended next step.
// The prerendered page holds the new learner's choices, so a first visit doesn't move when progress loads
// (Stage 6.2: it was a layout shift of 0.16). A returning learner's browser hides them before the first paint
// (the data-learner attribute, set by the head script in nuxt.config.ts) and keeps the card's 12rem for the
// next step.
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const next = useNextStep()
const { stepPath, stepLabel } = usePathNames()
const likely = useLikelyInput()

const isNew = computed(() => !Object.keys(progress.data.lessons).length && !progress.data.placement && !progress.data.results.length)
const learned = useLearned()
const hasPractised = computed(() => learned.value.size > 0)
// "Set 2 · ฉ chɔ̌ɔ chìng", "Concept 2 · Mai ek (◌่)", "Set 2 · Set practice".
const nextLabel = computed(() => (next.value ? stepLabel(next.value) : null))

const typingOptions: { value: NonNullable<ProgressData['typing']>, key: string }[] = [
  { value: 'yes', key: 'yes' },
  { value: 'no', key: 'no' },
  { value: 'phone', key: 'phone' },
]
// A new learner on a phone with no keyboard: "I'll use a phone" is chosen for them (they can change it).
onMounted(() => {
  watch([() => progress.loaded, likely], ([loaded, input]) => {
    if (loaded && isNew.value && progress.data.typing === null && input === 'screen') progress.setTyping('phone')
  }, { immediate: true })
})
</script>

<template>
  <section class="start" :class="{ 'start--loaded': progress.loaded }" :aria-busy="!progress.loaded">
    <div v-if="!progress.loaded || isNew" class="start__new">
      <h2>{{ t('lessons.startHeading') }}</h2>
      <fieldset class="start__typing">
        <legend>{{ t('lessons.typingQuestion') }}</legend>
        <label v-for="o in typingOptions" :key="o.value" class="check">
          <input type="radio" name="typing" :value="o.value" :checked="progress.data.typing === o.value" @change="progress.setTyping(o.value)">
          {{ t(`lessons.typing.${o.key}`) }}
        </label>
        <p class="start__hint">{{ t('lessons.typingHint') }}</p>
      </fieldset>
      <p class="start__actions">
        <NuxtLink v-if="next" :to="stepPath(next)" class="btn btn--primary">{{ t('lessons.startFromOne') }}</NuxtLink>
        <NuxtLink :to="localePath('/lessons/check')" class="btn">{{ t('lessons.checkStart') }}</NuxtLink>
      </p>
      <p class="start__hint">{{ t('lessons.checkHint') }}</p>
      <p class="start__hint">
        {{ t('lessons.haveFile') }} <NuxtLink :to="`${localePath('/settings')}#progress-file`">{{ t('lessons.loadFile') }}</NuxtLink>
      </p>
    </div>
    <template v-else-if="progress.loaded">
      <h2>{{ next ? t('lessons.nextHeading') : t('lessons.allDone') }}</h2>
      <p v-if="nextLabel" class="start__next">{{ nextLabel }}</p>
      <p class="start__actions">
        <NuxtLink v-if="next" :to="stepPath(next)" class="btn btn--primary">{{ t('lessons.continue') }}</NuxtLink>
        <NuxtLink v-if="hasPractised" :to="localePath('/lessons/review')" class="btn">{{ t('lessons.practiseWeakest') }}</NuxtLink>
        <NuxtLink :to="localePath('/lessons/check')" class="btn btn--link">{{ t('lessons.checkAgain') }}</NuxtLink>
      </p>
    </template>
  </section>
</template>

<style scoped lang="scss">
.start {
  @include surface;
  display: grid;
  gap: $space-3;
  min-height: 12rem;
  padding: $space-4 $space-5;

  h2,
  p {
    margin: 0;
  }

  h2 {
    font-size: $text-xl;
  }

  &__new {
    display: grid;
    gap: $space-3;
  }

  &__typing {
    display: grid;
    gap: $space-1;
    margin: 0;
    padding: 0;
    border: 0;

    legend {
      margin-bottom: $space-2;
      font-weight: 700;
    }
  }

  &__next {
    font-size: $text-lg;
    font-weight: 600;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-3;
  }

  &__hint {
    color: var(--muted);
    font-size: $text-sm;
  }
}

// The whole selector is inside :global(): Vue keeps only what's inside it, so `:global(:root[…]) .start…` became
// `:root[…]` alone and hid every page for returning learners (Stage 6.2.3).
:global(:root[data-learner='returning'] .start:not(.start--loaded) .start__new) {
  visibility: hidden;
  height: 0;
  overflow: hidden;
}
</style>
