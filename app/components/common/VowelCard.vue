<script setup lang="ts">
import { phraseId } from '#content/phrases'
import type { Vowel } from '#shared/types/content'
import { vowelById } from '#content/vowels'
import { slugOf } from '~/utils/slugs'

// Everything about one vowel. Used by the Vowel Explorer and, from Stage 4, vowel lessons.
const props = withDefaults(defineProps<{
  vowel: Vowel
  headingTag?: 'h1' | 'h2' | 'h3'
  /** Link the short/long partner to its explorer page. */
  linkPartner?: boolean
}>(), { headingTag: 'h2', linkPartner: true })

// `played`: the name, or Play all, was heard to the end (a lesson's Continue waits for it).
const emit = defineEmits<{ played: [] }>()
const { t, te } = useI18n()
// Tapping the big vowel plays it too (the 🔊 button is the keyboard and screen-reader route).
const player = ref<{ play: () => void } | null>(null)
const audio = useAudio()
// Play all (or R): the vowel, then each example word, one after another. Pressed again, it stops.
const sounds = computed(() => [
  { id: props.vowel.id },
  ...props.vowel.examples.map(ex => ({ id: phraseId(ex.thai), text: ex.thai })),
])
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const canPlayAll = computed(() => mounted.value && audio.canPlay(props.vowel.id))
const playingAll = computed(() => audio.playingInTurn.value)
async function playAll() {
  if (playingAll.value) return audio.stop()
  // Heard once every sound has played to its end (stopped part-way, it doesn't count: Stage 6.4.2).
  if (await audio.playAll(sounds.value)) emit('played')
}
defineExpose({ play: () => player.value?.play(), playAll })
useShortcuts({ play: () => (canPlayAll.value ? playAll() : false) })
// One clip per Thai text (content/phrases.ts), shared with every other place that says the same word.
const playWord = (_id: string, thai: string) => void audio.play(phraseId(thai), thai)
// The ring on what's sounding now: the vowel, or one of its words.
const now = audio.nowPlaying
const playing = (id: string) => now.value === id
const localePath = useLocalePath()

const partner = computed(() => (props.vowel.pairId ? vowelById.get(props.vowel.pairId) : undefined))
const positions = computed(() =>
  props.vowel.position.length
    ? props.vowel.position.map(p => t(`content.position.${p}`)).join(', ')
    : t('vowelCard.positionNone'),
)
</script>

<template>
  <article class="vowel-card" :aria-labelledby="`vowel-${vowel.id}`">
    <!-- data-tip: the parts the first card's tips point at (CoachTips, Stage 6.3). -->
    <ThaiText class="vowel-card__form" :class="{ 'now-playing': playing(vowel.id) }" aria-hidden="true" data-tip="form" @click="player?.play()">{{ vowel.form }}</ThaiText>

    <div class="vowel-card__title" data-tip="name">
      <component :is="headingTag" :id="`vowel-${vowel.id}`" class="vowel-card__name">
        <ThaiText class="visually-hidden">{{ vowel.form }}</ThaiText>
        {{ vowel.roman }} · {{ t(`content.length.${vowel.length}`) }}
      </component>
      <PlayButton ref="player" icon :item-id="vowel.id" :label="t('vowelCard.playName')" @played="emit('played')" />
    </div>

    <dl class="vowel-card__facts">
      <div data-tip="position">
        <dt>{{ t('vowelCard.position') }}</dt>
        <dd>{{ positions }}</dd>
      </div>
      <div v-if="partner">
        <dt>{{ t('vowelCard.pair') }}</dt>
        <dd>
          <NuxtLink v-if="linkPartner" :to="localePath(`/explore/vowels/${slugOf(partner.id)}`)">
            <ThaiText>{{ partner.form }}</ThaiText> {{ partner.roman }} ({{ t(`content.length.${partner.length}`) }})
          </NuxtLink>
          <template v-else>
            <ThaiText>{{ partner.form }}</ThaiText> {{ partner.roman }}
          </template>
        </dd>
      </div>
    </dl>

    <!-- Example words, always shown: each row is one button that plays the word (no heading needed). -->
    <ul v-if="vowel.examples.length" class="vowel-card__examples" data-tip="examples" :aria-label="t('vowelCard.examples')">
      <li v-for="ex in vowel.examples" :key="ex.id">
        <!-- Named by what it shows (WCAG 2.5.3 Label in Name), after a hidden "Hear". -->
        <button type="button" class="vowel-card__example" :class="{ 'now-playing': playing(phraseId(ex.thai)) }" :aria-current="playing(phraseId(ex.thai)) || undefined" @click="playWord(ex.id, ex.thai)">
          <span class="visually-hidden">{{ t('vowelCard.hear') }} </span>
          <ThaiText class="vowel-card__word">{{ ex.thai }}</ThaiText>
          <span class="vowel-card__gloss">{{ ex.roman }} · {{ t(`content.vowelExample.${ex.id}`) }}</span>
          <span class="vowel-card__speaker" aria-hidden="true">🔊</span>
        </button>
      </li>
    </ul>
    <p v-else class="vowel-card__none">{{ t('vowelCard.noExamples') }}</p>
    <!-- A spelling change worth knowing (Stage 6.4: เออ is written เอิ before a final consonant, as in เดิน). -->
    <p v-if="te(`content.vowelNote.${vowel.id}`)" class="vowel-card__none">{{ t(`content.vowelNote.${vowel.id}`) }}</p>
    <p v-if="vowel.examples.length && canPlayAll" class="vowel-card__all">
      <button type="button" class="btn btn--small" aria-keyshortcuts="R" @click="playAll">
        <span aria-hidden="true">{{ playingAll ? '■' : '▶' }}</span> {{ playingAll ? t('vowelCard.stop') : t('vowelCard.playAll') }}
        <KeyHint k="R" />
      </button>
    </p>
  </article>
</template>

<style scoped lang="scss">
.vowel-card {
  @include surface;
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-5;

  @include below(440px) {
    padding: $space-4;
  }
  border-top: 6px solid var(--accent);

  // The big vowel shrinks on short screens so the whole card and Previous/Next fit.
  &__form {
    cursor: pointer;
    align-self: center;
    font-size: clamp(3.5rem, min(18vw, 12.5dvh), #{$thai-display});
    font-weight: 700;
    line-height: 1.1;
  }

  &__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: $space-2 $space-3;
  }

  // Paiboon+ uses IPA letters (ɔ, ʉ, ɛ, ə) that the display face lacks, so romanisation uses the body face.
  &__name {
    margin: 0;
    text-align: center;
    font-family: $font-body;
    font-size: clamp(1.625rem, 8vw, 2.5rem);
    font-weight: 700;
  }

  @include below(760px) {
    gap: $space-2;
  }

  &__all {
    margin: 0;
  }

  &__none {
    margin: 0;
    color: var(--muted);
  }

  // Always two columns, as on the letter card.
  &__facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $space-3 $space-4;
    margin: 0;

    dt {
      color: var(--muted);
      font-size: $text-sm;
    }

    dd {
      margin: 0;
      font-weight: 600;
    }
  }

  h3 {
    font-size: $text-base;
  }

  &__examples {
    display: grid;
    gap: $space-1;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  // The whole row plays the word: about 36px tall, but the tap area is the full width.
  &__example {
    display: flex;
    align-items: center;
    gap: $space-2 $space-3;
    width: 100%;
    min-height: 34px;
    padding: 2px $space-2;
    border: 1px solid var(--line);
    border-radius: $radius-control;
    background: var(--surface);
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;

    &:hover {
      background: var(--bg);
    }
  }

  &__gloss {
    flex: 1;
    min-width: 0;
    color: var(--muted);
    font-size: $text-sm;
  }

  &__speaker {
    flex: none;
  }

  &__word {
    flex: none;
    font-size: $text-xl;
    font-weight: 600;
  }
}
</style>
