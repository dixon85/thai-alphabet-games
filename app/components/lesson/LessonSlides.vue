<script setup lang="ts">
import { phraseId } from '#content/phrases'
import { letterByChar } from '#content/letters'
import { slideExamples } from '#content/slides'

// A few explanation slides (a concept lesson, a Keyboard basics step), one at a time, with examples to hear.
// Text lives in i18n (lessonSlides.<kind>.<item>); some keyboard slides add a picture of the keyboard.
const props = defineProps<{ kind: 'concept' | 'keyboard', item: string }>()
const emit = defineEmits<{ done: [] }>()
const { t, tm, rt } = useI18n()

interface Example { thai: string, roman: string, note?: string }
interface Slide { title: string, body: string, examples: Example[] }
const read = (v: unknown) => rt(v as Parameters<typeof rt>[0])
// The Thai examples are content (content/slides.ts); their English notes sit with the slide's text in i18n.
const slides = computed<Slide[]>(() => ((tm(`lessonSlides.${props.kind}.${props.item}`) as unknown[]) ?? []).map((raw, i) => {
  const s = raw as Record<string, unknown>
  const notes = (s.notes as unknown[] | undefined) ?? []
  const examples = (slideExamples[`${props.kind}/${props.item}`]?.[i] ?? []).map((ex, j) => {
    const note = notes[j] ? read(notes[j]) : ''
    return { ...ex, note: note || undefined }
  })
  return { title: read(s.title), body: read(s.body), examples }
}))

// Keyboard pictures for Keyboard basics: the bumps (both index-finger keys marked), the finger colours (every
// finger's home key filled), reaching.
const VISUALS: Record<string, (string | null)[]> = {
  'home-position': [null, 'home', 'fingers'],
  'reach': ['reach', null],
  'first-words': [null],
}
// A single letter uses its letter-name clip; a word its phrase clip (content/phrases.ts), or the device voice.
const itemIdFor = (thai: string) => letterByChar.get(thai)?.id ?? phraseId(thai)
const index = ref(0)
const slide = computed(() => slides.value[index.value])
const visual = computed(() => (props.kind === 'keyboard' ? VISUALS[props.item]?.[index.value] ?? null : null))
const indexFingers = [{ hand: 'left', finger: 'index' }, { hand: 'right', finger: 'index' }] as const
const BUMP_KEYS = ['ด', '่'] as const
// The home row, left little finger to right little finger.
const HOME_KEYS = ['ฟ', 'ห', 'ก', 'ด', '่', 'า', 'ส', 'ว'] as const
const allFingers = (['left', 'right'] as const).flatMap(hand => (['pinky', 'ring', 'middle', 'index'] as const).map(finger => ({ hand, finger })))
const last = computed(() => index.value >= slides.value.length - 1)

function next() {
  if (last.value) emit('done')
  else index.value += 1
}
function previous() {
  if (index.value === 0) return false
  index.value -= 1
}

// Each new slide's title takes focus, so a screen reader reads the slide; Enter and → still go on.
const title = ref<HTMLElement | null>(null)
watch(index, () => void nextTick(() => title.value?.focus()))

// The examples one after another (Play all, or R), each by its letter or word clip.
const audio = useAudio()
const exampleSounds = computed(() => (slide.value?.examples ?? []).map(ex => ({ id: itemIdFor(ex.thai), text: ex.thai })))
const playingAll = computed(() => audio.playingInTurn.value)
function playAll() {
  if (!exampleSounds.value.length) return false
  if (playingAll.value) return audio.stop()
  void audio.playAll(exampleSounds.value)
}
// Enter waits a moment after the slides open, so the press that ended the step before can't skip the first.
const shownAt = useShownAt(() => true)
const guarded = (fn: () => unknown) => () => {
  if (performance.now() - shownAt() >= ENTER_GUARD_MS) fn()
}
useShortcuts({ enter: guarded(next), next: guarded(next), previous, play: playAll })

</script>

<template>
  <div v-if="slide" class="slides">
    <ProgressBar hide-label :current="index + 1" :total="slides.length" />
    <h2 ref="title" tabindex="-1" class="slides__title">{{ slide.title }}</h2>
    <p class="slides__body">{{ slide.body }}</p>
    <ul v-if="slide.examples.length" class="slides__examples">
      <li v-for="ex in slide.examples" :key="ex.thai">
        <ThaiText class="slides__thai">{{ ex.thai }}</ThaiText>
        <span>{{ ex.roman }}</span>
        <span v-if="ex.note" class="slides__note">{{ ex.note }}</span>
        <PlayButton icon :item-id="itemIdFor(ex.thai)" :text="ex.thai" :label="t('gameUi.hearAnswer', { name: ex.roman })" :show-note="false" />
      </li>
    </ul>
    <p v-if="slide.examples.length > 1" class="slides__all">
      <button type="button" class="btn btn--small" aria-keyshortcuts="R" @click="playAll">
        <span aria-hidden="true">{{ playingAll ? '■' : '▶' }}</span> {{ playingAll ? t('vowelCard.stop') : t('vowelCard.playAll') }}
        <KeyHint k="R" />
      </button>
    </p>
    <template v-if="visual === 'home'">
      <KeyboardKedmanee :interactive="false" :marks="BUMP_KEYS" fingers />
      <FingerHands :fingers="indexFingers" />
    </template>
    <template v-else-if="visual === 'fingers'">
      <KeyboardKedmanee :interactive="false" :rest="HOME_KEYS" fingers />
      <FingerHands :fingers="allFingers" :caption="t('fingers.homeRow')" />
    </template>
    <KeyboardKedmanee v-else-if="visual === 'reach'" :interactive="false" next="ร" fingers />
    <p class="game__actions">
      <button v-if="index > 0" type="button" class="btn" aria-keyshortcuts="ArrowLeft" @click="previous">{{ t('lesson.back') }}<KeyHint k="←" /></button>
      <button type="button" class="btn btn--primary" aria-keyshortcuts="Enter ArrowRight" @click="next">
        {{ last ? t('lesson.slidesDone') : t('gameUi.next') }}<KeyHint k="Enter" />
      </button>
    </p>
  </div>
</template>

<style scoped lang="scss">
.slides {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: $space-3;
  width: 100%;
  max-width: 44rem;

  &__title {
    margin: 0;
    font-size: $text-xl;
  }

  &__all {
    margin: 0;
  }

  &__body {
    margin: 0;
  }

  &__examples {
    display: grid;
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: $space-2 $space-3;
    }
  }

  &__thai {
    font-size: $text-xl;
    font-weight: 700;
  }

  &__note {
    color: var(--muted);
    font-size: $text-sm;
  }

  .game__actions {
    display: flex;
    gap: $space-3;
    margin: 0;
  }
}
</style>
