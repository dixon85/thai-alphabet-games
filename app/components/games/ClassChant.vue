<script setup lang="ts">
import { phraseId } from '#content/phrases'
import type { ConsonantClass } from '#shared/types/content'
import { chants, chantText, chantWordFor } from '#content/chants'

// One class chant with a 🔊, and the word for `letter` highlighted (bold and underlined, not colour alone).
const props = defineProps<{ cls: ConsonantClass, letter?: string }>()
const { t } = useI18n()
// The Paiboon+ line under the Thai helps learners chant along before they can read every letter.
const showRoman = useRomanisation()
const words = computed(() => chants[props.cls] ?? [])
const match = computed(() => (props.letter ? chantWordFor(props.letter, props.cls) : null))
</script>

<template>
  <span class="chant">
    <span class="chant__lines">
    <ThaiText class="chant__words">
      <template v-for="(w, i) in words" :key="w.thai">
        <!-- Brackets open before the first optional word and close after the last one. -->
        {{ w.optional && !words[i - 1]?.optional ? '(' : '' }}<mark v-if="match?.index === i" class="chant__hit">{{ w.thai }}</mark><template v-else>{{ w.thai }}</template>{{ w.optional && !words[i + 1]?.optional ? ')' : '' }}{{ i < words.length - 1 ? ' ' : '' }}
      </template>
    </ThaiText>
    <span v-if="showRoman" class="chant__roman">
      <template v-for="(w, i) in words" :key="w.roman + i">{{ w.optional && !words[i - 1]?.optional ? '(' : '' }}<mark v-if="match?.index === i" class="chant__hit">{{ w.roman }}</mark><template v-else>{{ w.roman }}</template>{{ w.optional && !words[i + 1]?.optional ? ')' : '' }}{{ i < words.length - 1 ? ' ' : '' }}</template>
    </span>
    </span>
    <PlayButton icon :item-id="phraseId(chantText(cls))" :text="chantText(cls)" :label="t('classSort.hearChant', { class: t(`content.class.${cls}`).toLowerCase() })" :show-note="false" />
    <span v-if="match?.soundsLike" class="chant__note">
      <ThaiText>{{ letter }}</ThaiText>{{ ` ${t('classSort.soundsLikeJoin')} ` }}<ThaiText>{{ match.soundsLike }}</ThaiText>
    </span>
  </span>
</template>

<style scoped lang="scss">
.chant {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: $space-1 $space-2;

  &__lines {
    display: grid;
    gap: 0;
  }

  // Paiboon+ uses IPA letters the display face lacks, so it uses the body face.
  &__roman {
    color: var(--muted);
    font-family: $font-body;
    font-size: 0.8em;
    font-weight: 400;
  }

  &__hit {
    padding: 0 0.1em;
    border-radius: 3px;
    background: var(--bg);
    color: inherit;
    font-weight: 800;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.25em;
  }

  &__note {
    flex-basis: 100%;
    color: var(--muted);
    font-size: $text-sm;
  }
}
</style>
