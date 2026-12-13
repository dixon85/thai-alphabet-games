<script setup lang="ts">
import { units } from '#content/curriculum'
import { phraseId } from '#content/phrases'
import { readNowWords, type ReadNowWord } from '#content/readNow'

// "Words you can read now" (Stage 6.4), at the end of a set's last lesson and on its results page: the set's new
// real words, every letter one the learner knows. Read each, then tap to check: the tap plays it and shows its
// sound and meaning (hidden until then, so it's read, not looked up). "All your words" opens every set's so far.
const props = defineProps<{ unitId: string }>()
const { t } = useI18n()
const audio = useAudio()

const own = computed(() => readNowWords[props.unitId] ?? [])
const earlier = computed(() => {
  const index = units.findIndex(u => u.id === props.unitId)
  return units.slice(0, index).flatMap(u => readNowWords[u.id] ?? [])
})
const shown = ref<Set<string>>(new Set())
function check(w: ReadNowWord) {
  shown.value = new Set([...shown.value, w.id])
  void audio.play(phraseId(w.thai), w.thai)
}
</script>

<template>
  <section v-if="own.length" class="read-now" aria-labelledby="read-now-heading">
    <h2 id="read-now-heading" class="read-now__heading">{{ t('readNow.heading') }}</h2>
    <p class="read-now__lead">{{ t('readNow.lead') }}</p>
    <ul class="read-now__words">
      <li v-for="w in own" :key="w.id">
        <button type="button" class="read-now__word" :class="{ 'now-playing': audio.nowPlaying.value === phraseId(w.thai) }" @click="check(w)">
          <ThaiText class="read-now__thai">{{ w.thai }}</ThaiText>
          <span class="read-now__more" :class="{ 'read-now__more--hidden': !shown.has(w.id) }">{{ ' ' }}{{ w.roman }} · {{ t(`content.readNow.${w.id}`) }}</span>
        </button>
      </li>
    </ul>
    <details v-if="earlier.length" class="read-now__all">
      <summary>{{ t('readNow.all', { n: earlier.length + own.length }) }}</summary>
      <ul class="read-now__list">
        <li v-for="w in [...earlier, ...own]" :key="w.id">
          <button type="button" class="read-now__plain" @click="audio.play(phraseId(w.thai), w.thai)">
            <ThaiText>{{ w.thai }}</ThaiText> <span>{{ w.roman }} · {{ t(`content.readNow.${w.id}`) }}</span>
          </button>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped lang="scss">
.read-now {
  display: grid;
  gap: $space-2;
  width: 100%;

  &__heading {
    margin: 0;
    font-size: $text-lg;
  }

  &__lead {
    margin: 0;
    color: var(--muted);
  }

  &__words {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr));
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__word {
    @include surface;
    display: grid;
    justify-items: center;
    width: 100%;
    padding: $space-2;
    border: 2px solid var(--line);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  &__thai {
    font-size: $text-xl;
    font-weight: 700;
  }

  &__more {
    color: var(--muted);
    font-size: $text-sm;

    // Kept in place, so a word's box doesn't grow when it's checked.
    &--hidden {
      visibility: hidden;
    }
  }

  &__all summary {
    cursor: pointer;
  }

  &__list {
    display: flex;
    flex-wrap: wrap;
    gap: $space-1 $space-3;
    margin: $space-2 0 0;
    padding: 0;
    list-style: none;
  }

  &__plain {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
}
</style>
