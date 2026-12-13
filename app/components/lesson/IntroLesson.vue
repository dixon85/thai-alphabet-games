<script setup lang="ts">
import { letterById } from '#content/letters'
import { phraseId } from '#content/phrases'
import { introClassPair, introNameLetters, introSoundAlikeAnswer, introSoundAlikes, introSplit, introTones, introVowels } from '#content/intro'

// How Thai writing works (Stage 6.4): six screens before Keyboard basics, each with one thing to hear or touch.
// Nothing is scored, and every screen has Skip. A grounding in the main ideas (names, vowel positions, tones,
// classes, no spaces) before the letters, so attention goes to the letters themselves (pre-training: the
// Teaching Approach doc). The rules come later, where they're used.
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
const audio = useAudio()

const SCREENS = 6
const index = ref(0)
const last = computed(() => index.value === SCREENS - 1)
const n = computed(() => index.value + 1)
const title = ref<HTMLElement | null>(null)
watch(index, () => void nextTick(() => title.value?.focus()))
function next() {
  if (!ready.value) return false
  if (last.value) emit('done')
  else index.value += 1
}
function previous() {
  if (index.value === 0) return false
  index.value -= 1
}
const shownAt = useShownAt(() => true)
const guarded = (fn: () => unknown) => () => {
  if (performance.now() - shownAt() >= ENTER_GUARD_MS) fn()
}
useShortcuts({ enter: guarded(next), next: guarded(next), previous, play: () => (screenSounds.value.length ? playScreen() : false) })

// Next waits until the screen's sounds have each been heard to the end, its task is done, and nothing is still
// playing, feedback included (Stage 6.4.2). Skip is always there. A sound the device can't play (no Thai voice
// and no recording) counts as heard, as on a card.
const heard = ref<Set<string>>(new Set())
const markHeard = (ids: readonly string[]) => (heard.value = new Set([...heard.value, ...ids]))
const counted = (id: string) => heard.value.has(id) || (audio.voicesLoaded.value && !audio.canPlay(id))
async function hear(id: string, text?: string) {
  if (await audio.playToEnd(id, text) !== 'none') markHeard([id])
}
const say = (thai: string) => void hear(phraseId(thai), thai)
const sayLetter = (id: string) => void hear(id)
const busy = computed(() => audio.nowPlaying.value !== null || audio.playingInTurn.value)

// Play all (or R) where listening is the screen's point: the names, the tones, the class pair. Not where the
// sound is the result of an action (placing a vowel, splitting the phrase) or would give away the tone question.
const screenSounds = computed<{ id: string, text?: string }[]>(() => {
  if (n.value === 1) return introNameLetters.map(id => ({ id }))
  if (n.value === 2) return introSoundAlikes.map(id => ({ id }))
  if (n.value === 4) return introTones.map(x => ({ id: phraseId(x.thai), text: x.thai }))
  if (n.value === 5) return introClassPair.map(x => ({ id: phraseId(x.thai), text: x.thai }))
  return []
})
const playingAll = computed(() => audio.playingInTurn.value)
async function playScreen() {
  if (playingAll.value) return audio.stop()
  const sounds = screenSounds.value
  if (await audio.playAll(sounds)) markHeard(sounds.map(x => x.id))
}
const playing = (id: string) => audio.nowPlaying.value === id
const letter = (id: string) => letterById.get(id)!

// Screen 2: which one is kɔɔ kwaai? A wrong pick plays both names again.
const alikePick = ref<string | null>(null)
function pickAlike(id: string) {
  alikePick.value = id
  if (id === introSoundAlikeAnswer) sayLetter(id)
  else void audio.playAll(introSoundAlikes.map(l => ({ id: l })))
}

// Screen 3: vowels onto ก, by dragging, by tapping a vowel then ก, or with Enter on a vowel.
const placed = ref<string[]>([])
const chosen = ref<string | null>(null)
const latest = computed(() => introVowels.find(v => v.mark === placed.value.at(-1)) ?? null)
const target = ref<HTMLElement | null>(null)
function place(mark: string) {
  const v = introVowels.find(x => x.mark === mark)
  if (!v) return
  if (!placed.value.includes(mark)) placed.value = [...placed.value, mark]
  else placed.value = [...placed.value.filter(m => m !== mark), mark]
  chosen.value = null
  say(v.syllable)
}
/** A vowel as shown on its chip, on the dotted circle: ◌า, เ◌. */
const chipText = (mark: string) => (mark === 'เ' ? 'เ◌' : `◌${mark}`)
function choose(mark: string) {
  chosen.value = chosen.value === mark ? null : mark
}
function onTarget() {
  if (chosen.value) place(chosen.value)
}
// A drag with a pointer (mouse, finger or pen): the chip follows the pointer and lands if let go over ก.
const drag = ref<{ mark: string, x: number, y: number, dx: number, dy: number, moved: boolean } | null>(null)
function dragStart(e: PointerEvent, mark: string) {
  if (e.button !== 0) return
  drag.value = { mark, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false }
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
}
function dragMove(e: PointerEvent) {
  const d = drag.value
  if (!d) return
  d.dx = e.clientX - d.x
  d.dy = e.clientY - d.y
  if (Math.hypot(d.dx, d.dy) > 8) d.moved = true
}
function dragEnd(e: PointerEvent) {
  const d = drag.value
  drag.value = null
  if (!d?.moved) return
  const box = target.value?.getBoundingClientRect()
  if (box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom) place(d.mark)
  // A drag that ends elsewhere does nothing, and isn't taken as a tap.
  suppressClick = true
}
let suppressClick = false
function chipClick(mark: string) {
  if (suppressClick) {
    suppressClick = false
    return
  }
  choose(mark)
}
const chipStyle = (mark: string) => (drag.value?.mark === mark && drag.value.moved ? { transform: `translate(${drag.value.dx}px, ${drag.value.dy}px)` } : undefined)

// Screen 4: tap each tone, then hear one at random and say which it was.
const toneAsked = ref<(typeof introTones)[number] | null>(null)
const tonePick = ref<string | null>(null)
function askTone() {
  const pool = introTones.filter(x => x !== toneAsked.value)
  toneAsked.value = pool[Math.floor(Math.random() * pool.length)]!
  tonePick.value = null
  say(toneAsked.value.thai)
}
function pickTone(tone: string) {
  if (!toneAsked.value) return
  tonePick.value = tone
  if (tone !== toneAsked.value.tone) say(toneAsked.value.thai)
}
const toneRight = computed(() => !!toneAsked.value && tonePick.value === toneAsked.value.tone)

// Screen 6: tap the gaps between the clusters to split the phrase into words.
const splits = ref<number[]>([])
const wrongGap = ref<number | null>(null)
const wordStarts = introSplit.breaks as readonly number[]
const wordBounds = [0, ...wordStarts, introSplit.clusters.length]
function splitAt(gap: number) {
  if (splits.value.includes(gap)) return
  if (!wordStarts.includes(gap)) {
    wrongGap.value = null
    void nextTick(() => (wrongGap.value = gap))
    return
  }
  wrongGap.value = null
  const before = new Set(splits.value)
  splits.value = [...splits.value, gap].sort((a, b) => a - b)
  // The words this split finished (both edges now split, or the phrase's start or end), said in turn.
  const has = (i: number) => i === 0 || i === introSplit.clusters.length || splits.value.includes(i)
  const had = (i: number) => i === 0 || i === introSplit.clusters.length || before.has(i)
  const done = introSplit.words.filter((_, w) => has(wordBounds[w]!) && has(wordBounds[w + 1]!) && !(had(wordBounds[w]!) && had(wordBounds[w + 1]!)))
  void audio.playAll(done.map(w => ({ id: phraseId(w.thai), text: w.thai })))
}
const allSplit = computed(() => splits.value.length === wordStarts.length)

const allHeard = (ids: readonly string[]) => ids.every(counted)
const taskDone = computed(() => {
  switch (n.value) {
    case 1: return allHeard(introNameLetters)
    case 2: return allHeard(introSoundAlikes) && alikePick.value === introSoundAlikeAnswer
    case 3: return placed.value.length === introVowels.length
    case 4: return allHeard(introTones.map(x => phraseId(x.thai))) && toneRight.value
    case 5: return allHeard(introClassPair.map(x => phraseId(x.thai)))
    default: return allSplit.value
  }
})
const ready = computed(() => taskDone.value && !busy.value)
</script>

<template>
  <div class="intro">
    <ProgressBar hide-label :current="n" :total="SCREENS" />
    <h2 ref="title" tabindex="-1" class="intro__title">{{ t(`intro.s${n}.title`) }}</h2>
    <p class="intro__body">
      {{ t(`intro.s${n}.lead`) }} <strong>{{ t(`intro.s${n}.key`) }}</strong> {{ t(`intro.s${n}.rest`) }}
    </p>

    <!-- 1. Letter names -->
    <template v-if="n === 1">
      <p class="intro__do">{{ t('intro.s1.do') }}</p>
      <ul class="intro__tiles">
        <li v-for="id in introNameLetters" :key="id">
          <button type="button" class="intro__tile" :class="{ 'now-playing': playing(id) }" @click="sayLetter(id)">
            <ThaiText class="intro__glyph">{{ letter(id).char }}</ThaiText>
            <span>{{ letter(id).nameRoman }}</span>
          </button>
        </li>
      </ul>
    </template>

    <!-- 2. Sound-alikes, told apart by name -->
    <template v-else-if="n === 2">
      <ul class="intro__tiles">
        <li v-for="id in introSoundAlikes" :key="id">
          <button type="button" class="intro__tile" :class="{ 'now-playing': playing(id) }" @click="sayLetter(id)">
            <ThaiText class="intro__glyph">{{ letter(id).char }}</ThaiText>
            <span>{{ letter(id).nameRoman }}</span>
          </button>
        </li>
      </ul>
      <p :id="`ask-${n}`" class="intro__do">{{ t('intro.s2.ask') }}</p>
      <p class="intro__options" role="group" :aria-labelledby="`ask-${n}`">
        <button v-for="id in introSoundAlikes" :key="id" type="button" class="btn" :aria-pressed="alikePick === id" @click="pickAlike(id)">
          <ThaiText>{{ letter(id).char }}</ThaiText>
        </button>
      </p>
      <p class="intro__verdict" role="status">
        <template v-if="alikePick">{{ alikePick === introSoundAlikeAnswer ? t('intro.s2.right') : t('intro.s2.wrong') }}</template>
      </p>
    </template>

    <!-- 3. Vowels around the consonant -->
    <template v-else-if="n === 3">
      <p class="intro__do">{{ t('intro.s3.do') }}</p>
      <KeysOnly as="p" :shortcut="false" class="intro__keys">{{ t('intro.s3.doKeys') }}</KeysOnly>
      <div class="intro__place">
        <button
          ref="target"
          type="button"
          class="intro__target"
          :class="{ 'intro__target--ready': chosen }"
          :aria-label="t('intro.s3.target', { syllable: latest?.syllable ?? 'ก' })"
          @click="onTarget"
        >
          <ThaiText class="intro__glyph">{{ latest?.syllable ?? 'ก' }}</ThaiText>
        </button>
        <p class="intro__chips" role="group" :aria-label="t('intro.s3.vowels')">
          <button
            v-for="v in introVowels"
            :key="v.mark"
            type="button"
            class="intro__chip"
            :class="{ 'intro__chip--dragging': drag?.mark === v.mark && drag.moved, 'intro__chip--done': placed.includes(v.mark) }"
            :style="chipStyle(v.mark)"
            :aria-pressed="chosen === v.mark"
            :aria-label="t('intro.s3.vowel', { form: chipText(v.mark) })"
            @pointerdown="dragStart($event, v.mark)"
            @pointermove="dragMove"
            @pointerup="dragEnd"
            @pointercancel="drag = null"
            @keydown.enter.prevent="place(v.mark)"
            @click="chipClick(v.mark)"
          >
            <ThaiText>{{ chipText(v.mark) }}</ThaiText>
          </button>
        </p>
      </div>
      <p class="intro__verdict" role="status">
        <template v-if="latest">{{ t('intro.s3.placed', { syllable: latest.syllable, roman: latest.roman }) }}</template>
      </p>
    </template>

    <!-- 4. Five tones -->
    <template v-else-if="n === 4">
      <table class="intro__table">
        <thead>
          <tr>
            <th scope="col">{{ t('intro.tones.thai') }}</th>
            <th scope="col">{{ t('intro.tones.sound') }}</th>
            <th scope="col">{{ t('intro.tones.tone') }}</th>
            <th scope="col">{{ t('intro.tones.meaningHead') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in introTones" :key="x.thai" :class="{ 'now-playing': audio.nowPlaying.value === phraseId(x.thai) }">
            <td>
              <button type="button" class="intro__word" :aria-label="t('intro.hear', { thai: x.thai, roman: x.roman })" @click="say(x.thai)">
                <ThaiText>{{ x.thai }}</ThaiText> <span aria-hidden="true">🔊</span>
              </button>
            </td>
            <td>{{ x.roman }}</td>
            <td>{{ t(`intro.tones.shape.${x.tone}`) }}</td>
            <td>{{ t(`intro.tones.meaning.${x.tone}`) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="intro__note">{{ t('intro.s4.marks') }}</p>
      <p class="intro__do">
        <button type="button" class="btn" @click="askTone">{{ toneAsked ? t('intro.s4.another') : t('intro.s4.hearOne') }}</button>
      </p>
      <template v-if="toneAsked">
        <p :id="`ask-${n}`" class="intro__do">{{ t('intro.s4.ask') }}</p>
        <p class="intro__options" role="group" :aria-labelledby="`ask-${n}`">
          <button v-for="x in introTones" :key="x.tone" type="button" class="btn btn--small" :aria-pressed="tonePick === x.tone" @click="pickTone(x.tone)">
            {{ t(`lessonSlides.answers.${x.tone}`) }}
          </button>
        </p>
      </template>
      <p class="intro__verdict" role="status">
        <template v-if="tonePick && toneAsked">{{ toneRight ? t('intro.s4.right', { thai: toneAsked.thai, roman: toneAsked.roman, tone: t(`lessonSlides.answers.${toneAsked.tone}`) }) : t('intro.s4.wrong') }}</template>
      </p>
    </template>

    <!-- 5. Classes -->
    <template v-else-if="n === 5">
      <p class="intro__do">{{ t('intro.s5.do') }}</p>
      <ul class="intro__tiles">
        <li v-for="x in introClassPair" :key="x.thai">
          <button type="button" class="intro__tile" :class="{ 'now-playing': audio.nowPlaying.value === phraseId(x.thai) }" @click="say(x.thai)">
            <ThaiText class="intro__glyph">{{ x.thai }}</ThaiText>
            <span>{{ x.roman }}</span>
          </button>
          <ClassBadge :cls="letter(x.letterId).class" />
        </li>
      </ul>
    </template>

    <!-- 6. No spaces -->
    <template v-else>
      <p class="intro__do">{{ t('intro.s6.do') }}</p>
      <KeysOnly as="p" :shortcut="false" class="intro__keys">{{ t('intro.s6.doKeys') }}</KeysOnly>
      <p class="intro__phrase" :aria-label="t('intro.s6.phrase')">
        <template v-for="(c, i) in introSplit.clusters" :key="i">
          <button
            v-if="i > 0"
            type="button"
            class="intro__gap"
            :class="{ 'intro__gap--split': splits.includes(i), 'intro__gap--wrong': wrongGap === i }"
            :aria-label="t('intro.s6.gap', { a: introSplit.clusters[i - 1], b: c })"
            :aria-pressed="splits.includes(i)"
            @click="splitAt(i)"
          />
          <ThaiText class="intro__cluster">{{ c }}</ThaiText>
        </template>
      </p>
      <p class="intro__verdict" role="status">
        <template v-if="allSplit">{{ introSplit.words.map(w => `${w.thai} ${w.roman}`).join(' · ') }}: {{ t('intro.s6.meaning') }}</template>
        <template v-else-if="wrongGap !== null">{{ t('intro.s6.wrong') }}</template>
      </p>
    </template>

    <p v-if="screenSounds.length" class="intro__play-all">
      <button type="button" class="btn btn--small" aria-keyshortcuts="R" @click="playScreen">
        <span aria-hidden="true">{{ playingAll ? '■' : '▶' }}</span> {{ playingAll ? t('vowelCard.stop') : t('vowelCard.playAll') }}<KeyHint k="R" />
      </button>
    </p>

    <p class="game__actions intro__actions">
      <button v-if="index > 0" type="button" class="btn" aria-keyshortcuts="ArrowLeft" @click="previous">{{ t('lesson.back') }}<KeyHint k="←" /></button>
      <button type="button" class="btn btn--primary" :disabled="!ready" :aria-describedby="!ready ? 'intro-wait' : undefined" aria-keyshortcuts="Enter ArrowRight" @click="next">
        {{ last ? t('lesson.continue') : t('gameUi.next') }}<KeyHint k="Enter" />
      </button>
    </p>
    <p v-if="!ready" id="intro-wait" class="intro__note">{{ taskDone ? t('intro.waitSound') : t(`intro.s${n}.wait`) }}</p>
    <p v-if="!last" class="intro__skip">
      <button type="button" class="btn btn--link" @click="emit('done')">{{ t('intro.skip') }}</button>
    </p>
  </div>
</template>

<style scoped lang="scss">
.intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: $space-3;
  width: 100%;
  max-width: 44rem;
  text-align: center;

  &__title {
    margin: 0;
    font-size: $text-xl;
  }

  &__body,
  &__do,
  &__note,
  &__keys,
  &__skip,
  &__play-all {
    margin: 0;
  }

  &__note,
  &__keys {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__tiles {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: grid;
      justify-items: center;
      gap: $space-1;
    }
  }

  &__tile,
  &__target {
    @include surface;
    display: grid;
    justify-items: center;
    min-width: 6rem;
    padding: $space-2 $space-3;
    border: 2px solid var(--line);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  &__glyph {
    font-size: 2.75rem;
    line-height: 1.4;
  }

  &__options,
  &__chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-2;
    margin: 0;
  }

  &__verdict {
    min-height: 1.5em;
    margin: 0;
  }

  &__place {
    display: grid;
    justify-items: center;
    gap: $space-3;
  }

  &__target {
    min-width: 8rem;
    border-style: dashed;

    &--ready {
      border-color: var(--accent);
    }
  }

  &__chip {
    @include surface;
    min-width: 3.5rem;
    min-height: 3.5rem;
    border: 2px solid var(--line);
    color: inherit;
    font-size: $text-xl;
    cursor: grab;
    touch-action: none;

    &[aria-pressed='true'] {
      border-color: var(--accent);
      outline: 2px solid var(--accent);
    }

    &--dragging {
      position: relative;
      z-index: 2;
      cursor: grabbing;
    }

    &--done {
      opacity: 0.7;
    }
  }

  &__table {
    border-collapse: collapse;

    th,
    td {
      padding: $space-1 $space-2;
      border: 1px solid var(--line);
      text-align: left;
    }

    thead th {
      font-size: $text-sm;
    }
  }

  &__word {
    border: 0;
    background: none;
    color: inherit;
    font-size: $text-lg;
    cursor: pointer;
  }

  &__phrase {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    margin: 0;
    font-size: 2.25rem;
  }

  &__gap {
    width: 1.75rem;
    min-height: 3rem;
    margin: 0 -0.5rem;
    border: 0;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: color-mix(in srgb, var(--accent) 15%, transparent);
    }

    &--split {
      width: 2.5rem;
      margin: 0;
      background: linear-gradient(var(--accent), var(--accent)) center / 3px 70% no-repeat;
    }

    &--wrong {
      animation: intro-wobble 0.35s ease-in-out;
    }
  }

  &__actions {
    display: flex;
    gap: $space-3;
    margin: 0;
  }
}

@keyframes intro-wobble {
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}
</style>
