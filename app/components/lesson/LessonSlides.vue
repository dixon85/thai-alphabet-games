<script setup lang="ts">
import { phraseId } from '#content/phrases'
import { letterByChar } from '#content/letters'
import { slideExamples, slideQuestions, type SlideQuestion } from '#content/slides'

// A few explanation slides (a concept lesson, a Keyboard basics step), one at a time, with examples to hear.
// Text lives in i18n (lessonSlides.<kind>.<item>); some keyboard slides add a picture of the keyboard.
// practiceNext: a game or drill follows the slides, so the last slide's button says Practise it; otherwise
// Lesson complete is next and it says Continue, as a card does (Stage 6.4.2).
const props = withDefaults(defineProps<{ kind: 'concept' | 'keyboard', item: string, practiceNext?: boolean }>(), { practiceNext: true })
const emit = defineEmits<{ done: [] }>()
const { t, te, tm, rt } = useI18n()

interface Example { thai: string, roman: string, note?: string }
interface Question extends SlideQuestion { hint?: string }
interface Table { head: string[], rows: string[][] }
interface Slide { title: string, body: string, examples: Example[], questions: Question[], table: Table | null }
const read = (v: unknown) => rt(v as Parameters<typeof rt>[0])
// The Thai examples are content (content/slides.ts); their English notes sit with the slide's text in i18n.
const slides = computed<Slide[]>(() => ((tm(`lessonSlides.${props.kind}.${props.item}`) as unknown[]) ?? []).map((raw, i) => {
  const s = raw as Record<string, unknown>
  const notes = (s.notes as unknown[] | undefined) ?? []
  const examples = (slideExamples[`${props.kind}/${props.item}`]?.[i] ?? []).map((ex, j) => {
    const note = notes[j] ? read(notes[j]) : ''
    return { ...ex, note: note || undefined }
  })
  const hints = (s.hints as unknown[] | undefined) ?? []
  const questions = (slideQuestions[`${props.kind}/${props.item}`]?.[i] ?? []).map((q, j) => ({ ...q, hint: hints[j] ? read(hints[j]) : undefined }))
  const rawTable = s.table as { head: unknown[], rows: unknown[][] } | undefined
  const table = rawTable ? { head: rawTable.head.map(read), rows: rawTable.rows.map(r => r.map(read)) } : null
  return { title: read(s.title), body: read(s.body), examples, questions, table }
}))

// "Work one out" (Stage 6.4): pick an answer, see if it was right, hear the word. Not scored. The romanisation
// stays hidden until then, as it gives the answer away (its tone mark, its vowel).
const picked = ref<Record<string, string>>({})
const answerLabel = (key: string) => (te(`lessonSlides.answers.${key}`) ? t(`lessonSlides.answers.${key}`) : key)
function pick(q: Question, n: number, option: string) {
  const key = `${index.value}-${n}`
  if (picked.value[key]) return
  picked.value = { ...picked.value, [key]: option }
  if (q.roman) void audio.play(itemIdFor(q.thai), q.thai)
}
function verdict(q: Question, n: number): string {
  const p = picked.value[`${index.value}-${n}`]
  if (!p) return ''
  const answer = q.roman && q.roman !== q.answer ? `${answerLabel(q.answer)}, ${q.roman}` : answerLabel(q.answer)
  return t(p === q.answer ? 'lessonSlides.right' : 'lessonSlides.wrong', { answer })
}
const pickedOf = (n: number) => picked.value[`${index.value}-${n}`]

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
  if (!ready.value) return false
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
async function playAll() {
  if (!exampleSounds.value.length) return false
  if (playingAll.value) return audio.stop()
  const sounds = exampleSounds.value
  if (await audio.playAll(sounds)) markHeard(sounds.map(x => x.id))
}

// Next waits until every example on the slide has been heard to its end (its 🔊, or Play all), every Work one out
// question is answered, and nothing is still playing (Stage 6.4.4: the rule the introduction has, and the cards'
// Continue). A sound the device can't play counts as heard. Keyboard basics slides have neither, so never wait.
const heard = ref<Set<string>>(new Set())
const markHeard = (ids: readonly string[]) => (heard.value = new Set([...heard.value, ...ids]))
const counted = (id: string) => heard.value.has(id) || (audio.voicesLoaded.value && !audio.canPlay(id))
const examplesHeard = computed(() => exampleSounds.value.every(x => counted(x.id)))
const questionsAnswered = computed(() => (slide.value?.questions ?? []).every((_, n) => !!pickedOf(n)))
const busy = computed(() => audio.nowPlaying.value !== null || audio.playingInTurn.value)
const ready = computed(() => examplesHeard.value && questionsAnswered.value && !busy.value)
const waitLine = computed(() => {
  if (!examplesHeard.value) return t(questionsAnswered.value ? 'lessonSlides.wait.examples' : 'lessonSlides.wait.both')
  if (!questionsAnswered.value) return t('lessonSlides.wait.questions')
  return t('lessonSlides.wait.sound')
})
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
      <li v-for="ex in slide.examples" :key="ex.thai" :class="{ 'now-playing': audio.nowPlaying.value === itemIdFor(ex.thai) }" :aria-current="audio.nowPlaying.value === itemIdFor(ex.thai) || undefined">
        <ThaiText class="slides__thai">{{ ex.thai }}</ThaiText>
        <span>{{ ex.roman }}</span>
        <span v-if="ex.note" class="slides__note">{{ ex.note }}</span>
        <PlayButton icon :item-id="itemIdFor(ex.thai)" :text="ex.thai" :label="t('gameUi.hearAnswer', { name: ex.roman })" :show-note="false" @played="source => source !== 'none' && markHeard([itemIdFor(ex.thai)])" />
      </li>
    </ul>
    <p v-if="slide.examples.length > 1" class="slides__all">
      <button type="button" class="btn btn--small" aria-keyshortcuts="R" @click="playAll">
        <span aria-hidden="true">{{ playingAll ? '■' : '▶' }}</span> {{ playingAll ? t('vowelCard.stop') : t('vowelCard.playAll') }}
        <KeyHint k="R" />
      </button>
    </p>
    <table v-if="slide.table" class="slides__table">
      <thead><tr><th v-for="h in slide.table.head" :key="h" scope="col">{{ h }}</th></tr></thead>
      <tbody>
        <tr v-for="row in slide.table.rows" :key="row[0]">
          <th scope="row">{{ row[0] }}</th>
          <td v-for="(cell, c) in row.slice(1)" :key="c">{{ cell }}</td>
        </tr>
      </tbody>
    </table>
    <ul v-if="slide.questions.length" class="slides__questions">
      <li v-for="(q, n) in slide.questions" :key="`${index}-${n}`" class="slides__question">
        <span class="slides__ask">
          <ThaiText class="slides__thai">{{ q.thai }}</ThaiText>
          <span v-if="q.hint" class="slides__note">{{ q.hint }}</span>
        </span>
        <span class="slides__options" role="group" :aria-label="q.hint ? `${q.thai}, ${q.hint}` : q.thai">
          <button
            v-for="o in q.options"
            :key="o"
            type="button"
            class="btn btn--small slides__option"
            :class="{ 'slides__option--right': pickedOf(n) && o === q.answer, 'slides__option--wrong': pickedOf(n) === o && o !== q.answer }"
            :aria-pressed="pickedOf(n) === o"
            :aria-disabled="!!pickedOf(n) || undefined"
            @click="pick(q, n, o)"
          >
            <span v-if="pickedOf(n) && o === q.answer" aria-hidden="true">✓ </span>
            <span v-else-if="pickedOf(n) === o" aria-hidden="true">✗ </span>{{ answerLabel(o) }}
          </button>
        </span>
        <span class="slides__verdict" role="status">{{ verdict(q, n) }}</span>
      </li>
    </ul>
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
      <button type="button" class="btn btn--primary" :disabled="!ready" :aria-describedby="!ready ? 'slides-wait' : undefined" aria-keyshortcuts="Enter ArrowRight" @click="next">
        {{ last ? (practiceNext ? t('lesson.slidesDone') : t('lesson.continue')) : t('gameUi.next') }}<KeyHint k="Enter" />
      </button>
    </p>
    <p v-if="!ready" id="slides-wait" class="slides__note slides__wait">{{ waitLine }}</p>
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

  &__table {
    border-collapse: collapse;

    th,
    td {
      padding: $space-1 $space-3;
      border: 1px solid var(--line);
      text-align: left;
    }

    thead th {
      font-size: $text-sm;
    }
  }

  &__questions {
    display: grid;
    gap: $space-3;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__question {
    display: grid;
    justify-items: center;
    gap: $space-1;
  }

  &__ask {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    gap: $space-2;
  }

  &__options {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-2;
  }

  &__option--right {
    border-color: var(--good);
    background: color-mix(in srgb, var(--good) 18%, transparent);
  }

  &__option--wrong {
    border-color: var(--bad);
  }

  &__wait {
    margin: 0;
  }

  &__verdict {
    min-height: 1.5em;
    font-size: $text-sm;
  }

  .game__actions {
    display: flex;
    gap: $space-3;
    margin: 0;
  }
}
</style>
