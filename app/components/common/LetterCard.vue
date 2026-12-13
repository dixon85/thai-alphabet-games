<script setup lang="ts">
import type { Letter } from '#shared/types/content'

// Everything about one consonant. Used by the Letter Explorer and, from Stage 4, the lesson card.
const props = withDefaults(defineProps<{
  letter: Letter
  headingTag?: 'h1' | 'h2' | 'h3'
  showKeyboard?: boolean
}>(), { headingTag: 'h2', showKeyboard: true })

// `played`: the name was heard to the end (a lesson's Continue waits for it).
const emit = defineEmits<{ played: [] }>()
const { t } = useI18n()

const meaning = computed(() => t(`content.letter.${props.letter.id}.meaning`))
const thaiName = computed(() => `${props.letter.char} ${props.letter.pictureWord}`)

// Every fact fits one line on a phone. Where a short answer needs explaining ("Silent", "None", "y"),
// it carries an ⓘ that reveals the full sentence under the facts.
type NoteId = 'status' | 'start' | 'end' | 'family'
interface Fact { value: string, note?: string }
const startSound = computed<Fact>(() => (props.letter.initial
  ? { value: props.letter.initial }
  : { value: t('letterCard.silentShort'), note: t('letterCard.silent') }))
const endSound = computed<Fact>(() => {
  const f = props.letter.final
  if (f === 'y' || f === 'w') return { value: f, note: t('letterCard.partOfVowel') }
  return f ? { value: f } : { value: t('letterCard.noFinalShort'), note: t('letterCard.noFinal') }
})
const openNote = ref<NoteId | null>(null)
const toggle = (id: NoteId) => (openNote.value = openNote.value === id ? null : id)
const noteText = computed(() => {
  if (openNote.value === 'status' && status.value) return t(`letterCard.${status.value}`)
  if (openNote.value === 'start') return startSound.value.note
  if (openNote.value === 'end') return endSound.value.note
  if (openNote.value === 'family') return familyNote.value
  return undefined
})
const noteId = computed(() => `note-${props.letter.id}`)
// Sound-alikes taught before this letter (Stage 6.4): "k, like ข" on the start sound, and in the ⓘ note which one this is,
// how Thai tells them apart (by name) and, when the classes differ, that the tone can differ too.
const { locale } = useI18n()
const family = computed(() => soundFamily(props.letter.id))
const list = (items: string[]) => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(items)
// The letters it sounds like, two at most on the card (ฒ: ถ ท…); the note names them all.
const familyShort = computed(() => {
  const chars = family.value?.earlier.map(l => l.char) ?? []
  return chars.length > 2 ? `${chars.slice(0, 2).join(' ')}…` : chars.join(' ')
})
const familyNote = computed(() => {
  const f = family.value
  if (!f) return undefined
  const chars = list(f.earlier.map(l => l.char))
  const first = f.place <= 3
    ? t('letterCard.family.nth', { nth: t(`letterCard.family.place${f.place}`), sound: f.sound, chars, name: props.letter.nameRoman })
    : t('letterCard.family.joins', { sound: f.sound, chars, name: props.letter.nameRoman })
  const members = [...f.earlier, props.letter]
  const classes = [...new Set(members.map(l => l.class))]
  if (classes.length < 2) return first
  const parts = classes.map((cls) => {
    const of = members.filter(l => l.class === cls).map(l => l.char)
    return t(of.length > 1 ? 'letterCard.family.areClass' : 'letterCard.family.isClass', { chars: list(of), cls: t(`content.class.${cls}`).toLowerCase() })
  })
  return `${first} ${t('letterCard.family.classes', { list: list(parts) })}`
})
// Named as on the learner's own keyboard (Settings → Your keyboard).
const { keyName } = useKeyLabels()
const key = computed(() => keyName(props.letter.char))

// Tapping the big letter plays its name too (the 🔊 button is the keyboard and screen-reader route).
const audio = useAudio()
const player = ref<{ play: () => void } | null>(null)
// R plays the name (a letter card has one sound: its name, which ends with its picture word).
defineExpose({ play: () => player.value?.play() })
useShortcuts({ play: () => (player.value ? player.value.play() : false) })

// "Obsolete" / "Rare" sit in the card's top corner (no extra height); tapping shows the full sentence.
const status = computed(() => (props.letter.obsolete ? 'obsolete' : props.letter.rare ? 'rare' : null))

// On phones the keyboard map folds away: the key in the facts is the button that shows it.
// On wider screens the map is always shown.
const keyboardOpen = ref(false)
</script>

<template>
  <article class="letter-card" :class="`letter-card--${letter.class}`" :aria-labelledby="`letter-${letter.id}`">
    <button
      v-if="status"
      type="button"
      class="letter-card__tag"
      :aria-expanded="openNote === 'status'"
      :aria-controls="noteId"
      @click="toggle('status')"
    >
      {{ t(`letterCard.${status}Tag`) }} <span aria-hidden="true">ⓘ</span>
    </button>
    <!-- data-tip: the parts the first card's tips point at (CoachTips, Stage 6.3). -->
    <div class="letter-card__hero" data-tip="picture">
      <span class="letter-card__glyph-box" :class="{ 'now-playing': audio.nowPlaying.value === letter.id }" aria-hidden="true" @click="player?.play()"><ThaiText class="letter-card__glyph">{{ letter.char }}</ThaiText></span>
      <PictureWord :image="letter.image" :alt="meaning" size="fluid" />
    </div>

    <div class="letter-card__title" data-tip="name">
      <component :is="headingTag" :id="`letter-${letter.id}`" class="letter-card__name">
        <ThaiText class="visually-hidden">{{ letter.char }}</ThaiText>
        {{ letter.nameRoman }}
      </component>
      <PlayButton ref="player" icon :item-id="letter.id" :label="t('letterCard.playName')" @played="emit('played')" />
    </div>
    <p class="letter-card__thai">
      <ThaiText>{{ thaiName }}</ThaiText> · {{ meaning }}
    </p>

    <dl class="letter-card__facts">
      <div data-tip="class">
        <dt>{{ t('letterCard.class') }}</dt>
        <dd><ClassBadge :cls="letter.class" /></dd>
      </div>
      <div data-tip="sounds">
        <dt>{{ t('letterCard.start') }}</dt>
        <dd>
          <button v-if="startSound.note" type="button" class="letter-card__more" :aria-expanded="openNote === 'start'" :aria-controls="noteId" @click="toggle('start')">
            {{ startSound.value }} <span aria-hidden="true">ⓘ</span>
          </button>
          <!-- A sound-alike shares the start sound's line ("k, like ข"), so the facts stay two rows and the card
               fits an iPhone SE (Stage 6.4: a row of its own made ค's card 12 px too tall). -->
          <button v-else-if="family" type="button" class="letter-card__more" :aria-expanded="openNote === 'family'" :aria-controls="noteId" @click="toggle('family')">
            {{ startSound.value }}, {{ t('letterCard.family.like') }} <ThaiText>{{ familyShort }}</ThaiText> <span aria-hidden="true">ⓘ</span>
          </button>
          <template v-else>{{ startSound.value }}</template>
        </dd>
      </div>
      <div data-tip="sounds">
        <dt>{{ t('letterCard.end') }}</dt>
        <dd>
          <button v-if="endSound.note" type="button" class="letter-card__more" :aria-expanded="openNote === 'end'" :aria-controls="noteId" @click="toggle('end')">
            {{ endSound.value }} <span aria-hidden="true">ⓘ</span>
          </button>
          <template v-else>{{ endSound.value }}</template>
        </dd>
      </div>
      <div data-tip="key">
        <dt>{{ t('letterCard.key') }}</dt>
        <dd>
          <kbd class="letter-card__key" :class="{ 'letter-card__key--always': !showKeyboard }">{{ key }}</kbd>
          <button
            v-if="showKeyboard"
            type="button"
            class="letter-card__key-toggle"
            :aria-expanded="keyboardOpen"
            :aria-controls="`kbmap-${letter.id}`"
            @click="keyboardOpen = !keyboardOpen"
          >
            <kbd>{{ key }}</kbd>
            <span class="visually-hidden">{{ keyboardOpen ? t('letterCard.hideKeyboard') : t('letterCard.showKeyboard') }}</span>
            <span aria-hidden="true">{{ keyboardOpen ? '▴' : '▾' }}</span>
          </button>
        </dd>
      </div>
    </dl>
    <p :id="noteId" class="letter-card__status" :hidden="!noteText" aria-live="polite">{{ noteText }}</p>

    <section v-if="showKeyboard" class="letter-card__keyboard" :class="{ 'letter-card__keyboard--open': keyboardOpen }" :aria-labelledby="`kb-${letter.id}`">
      <h3 :id="`kb-${letter.id}`" class="letter-card__kb-heading">{{ t('letterCard.keyboardHeading') }}</h3>
      <div :id="`kbmap-${letter.id}`" class="letter-card__kb-map">
        <KeyboardKedmanee :next="letter.char" :interactive="false" fingers />
      </div>
    </section>
  </article>
</template>

<style scoped lang="scss">
.letter-card {
  @include surface;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-5;

  @include below(440px) {
    gap: $space-2;
    padding: $space-3 $space-4 $space-4;
  }
  border-top: 6px solid var(--c);

  &--mid { --c: var(--mid); }
  &--high { --c: var(--high); }
  &--low { --c: var(--low); }

  // Letter and picture always share one row, shrinking together on small screens so the card stays short.
  &__hero {
    // Sized from the screen's width and height, so short phones (iPhone SE) keep Previous/Next in view.
    --picture-size: clamp(80px, min(30vw, 17dvh), 160px);
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: center;
    gap: clamp(#{$space-3}, 4vw, #{$space-5});
  }

  // Same box as the large picture word, so the letter's body is centred on the picture and
  // tails below the line (ฎ ฏ ญ ฐ) stay inside the box instead of running into the name.
  &__glyph-box {
    cursor: pointer;
    display: grid;
    place-items: center;
    width: var(--picture-size);
    height: var(--picture-size);
    flex: none;
  }

  &__glyph {
    font-size: calc(var(--picture-size) * 0.6);
    font-weight: 700;
    line-height: 1;
    color: var(--c);
  }

  &__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: $space-2 $space-3;
  }

  // Paiboon+ uses IPA letters (ɔ, ʉ, ɛ, ə) that the display face lacks, so romanisation uses the body face.
  // Shrinks a little on phones so even the longest names stay on one line.
  &__name {
    margin: 0;
    text-align: center;
    font-family: $font-body;
    font-size: clamp(1.625rem, 8vw, 2.5rem);
    font-weight: 700;
  }

  &__thai {
    margin: 0 auto;
    text-align: center;
    font-size: $text-lg;
  }

  // "Obsolete" / "Rare" in the card's top-left corner (above the letter, never over the picture),
  // taking no height of its own.
  // An invisible ::after makes the tap area 44px without taking space.
  &__tag {
    position: absolute;
    top: $space-2;
    left: $space-3;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 0.25em;
    padding: 0 $space-1;
    line-height: 1.5;

    &::after {
      content: '';
      position: absolute;
      inset: -10px -4px;
    }

    border: 0;
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: $text-sm;
    font-weight: 600;
    text-decoration: underline dotted;
    cursor: pointer;
  }

  // A short fact with more to say ("None ⓘ"): looks like text, opens the note under the facts.
  &__more {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-decoration: underline dotted;
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      inset: -10px -8px;
    }
  }

  // The key: plain on wide screens; on phones it is also the button that shows the keyboard map.
  &__key-toggle {
    display: none;
    position: relative;
    align-items: center;
    gap: $space-1;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      inset: -10px -8px;
    }
  }


  &__status {
    margin: 0;
    padding: $space-2 $space-3;
    border-left: 4px solid var(--c);
    background: var(--bg);
    font-size: $text-sm;
  }

  // Below 1000px wide and 780px tall the map folds behind the key; taller screens have room for it,
  // decided by CSS alone so the server and browser render the same page.
  @media (max-width: 999.98px) and (max-height: 779.98px) {
    &__kb-heading {
      display: none;
    }

    // Hidden only where the toggle takes its place: with no map (lessons), the key stays (Stage 6.4.2: the
    // Keyboard fact was left empty on phones).
    &__key:not(.letter-card__key--always) {
      display: none;
    }

    &__key-toggle {
      display: inline-flex;
    }

    // Nothing left to show in the section until the map is opened.
    &__keyboard:not(.letter-card__keyboard--open) {
      display: none;
    }

    &__kb-map {
      margin-top: $space-1;
    }
  }

  // Always two columns: long values wrap inside their column, which still keeps the card shorter on phones.
  &__facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $space-2 $space-4;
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

  kbd {
    padding: 0 $space-2;
    border: 1px solid var(--line);
    border-bottom-width: 3px;
    border-radius: 4px;
    font-family: $font-display;
  }

  &__keyboard {
    margin-top: $space-3;

    h3 {
      font-size: $text-base;
    }
  }
}
</style>
