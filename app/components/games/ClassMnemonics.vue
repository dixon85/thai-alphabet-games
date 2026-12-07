<script setup lang="ts">
// The memory sentences for the three classes. Shown on Class Sort's start and result screens.
import { chants } from '#content/chants'

withDefaults(defineProps<{ headingTag?: 'h2' | 'h3' }>(), { headingTag: 'h2' })
const { t } = useI18n()
const headingId = useId()
</script>

<template>
  <section class="mnemonics" :aria-labelledby="headingId">
    <component :is="headingTag" :id="headingId" class="mnemonics__heading">{{ t('classSort.helpHeading') }}</component>
    <ul>
      <li v-for="cls in (['mid', 'high', 'low'] as const)" :key="cls" :class="`mnemonic mnemonic--${cls}`">
        <ClassBadge :cls="cls" />
        <p v-if="chants[cls]" class="mnemonic__thai"><ClassChant :cls="cls" /></p>
        <p>{{ t(`content.mnemonic.${cls}.meaning`) }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.mnemonics {
  @include surface;
  width: 100%;
  padding: $space-4;
  text-align: start;

  &__heading {
    margin: 0 0 $space-3;
    font-size: $text-lg;
    text-align: center;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: $space-3;
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

.mnemonic {
  display: grid;
  gap: $space-1;
  align-content: start;
  padding: $space-3;
  border-left: 4px solid var(--c);
  border-radius: $radius-control;
  background: var(--bg);

  &--mid { --c: var(--mid); }
  &--high { --c: var(--high); }
  &--low { --c: var(--low); }

  p {
    margin: 0;
    font-size: $text-sm;
  }

  &__thai {
    font-size: $text-lg !important;
    font-weight: 600;

    :deep(.chant) {
      justify-content: flex-start;
    }
  }
}
</style>
