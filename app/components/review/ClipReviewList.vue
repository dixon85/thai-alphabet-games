<script setup lang="ts">
import type { ReviewClip } from '~/composables/useClipReview'

// One group of clips on the review page (an audition voice, or the letters, vowels or keys): play each clip,
// mark it OK or wrong, and say what's wrong. Marks save as they change (useClipReview).
const props = defineProps<{
  listId: string
  title: string
  clips: readonly ReviewClip[]
  /** Inside a <details> whose summary already names the list: the heading is kept for screen readers only. */
  titleHidden?: boolean
}>()

const { t } = useI18n()
const { markOf, setVerdict, setNote, earlierOf } = useClipReview()
const { locale } = useI18n()
const day = (iso: string) => new Date(iso).toLocaleDateString(locale.value, { day: 'numeric', month: 'long', year: 'numeric' })
const { playing, playingList, play, playAll, stop } = useClipPlayer()

const onlyUnchecked = ref(false)
const checked = computed(() => props.clips.filter(c => markOf(c)).length)
const shown = computed(() => onlyUnchecked.value ? props.clips.filter(c => !markOf(c)) : props.clips)
const listPlaying = computed(() => playingList.value === props.listId)

function togglePlayAll() {
  if (listPlaying.value) stop()
  else void playAll(shown.value.map(c => c.src), props.listId)
}

const noteId = (clip: ReviewClip) => `${props.listId}-${clip.id}-note`
</script>

<template>
  <section class="clips" :aria-labelledby="`${listId}-title`">
    <header class="clips__head">
      <h3 :id="`${listId}-title`" :class="{ 'clips__title--hidden': titleHidden }">{{ title }}</h3>
      <p class="clips__count">{{ t('clipReview.checkedCount', { checked, total: clips.length }) }}</p>
      <slot name="extra" />
      <div class="clips__tools">
        <button type="button" class="btn btn--small" @click="togglePlayAll">
          <span aria-hidden="true">{{ listPlaying ? '■' : '▶' }}</span>
          {{ listPlaying ? t('clipReview.stop') : t('clipReview.playAll') }}
        </button>
        <label class="clips__filter">
          <input v-model="onlyUnchecked" type="checkbox">
          {{ t('clipReview.onlyUnchecked') }}
        </label>
      </div>
    </header>

    <p v-if="!shown.length" class="clips__empty">{{ t('clipReview.allChecked') }}</p>
    <ul v-else class="clips__list">
      <li
        v-for="clip in shown"
        :key="clip.id"
        class="clip"
        :class="{ 'is-playing': playing === clip.src, 'is-ok': markOf(clip)?.verdict === 'ok', 'is-wrong': markOf(clip)?.verdict === 'wrong' }"
      >
        <button type="button" class="clip__play" :aria-label="t('audio.playItem', { name: clip.name })" @click="play(clip.src)">
          <span aria-hidden="true">▶</span>
        </button>
        <span class="clip__what">
          <ThaiText class="clip__written">{{ clip.written }}</ThaiText>
          <span class="clip__name">{{ clip.name }}</span>
          <span class="clip__text">{{ t('clipReview.reads') }} <ThaiText>{{ clip.text }}</ThaiText></span>
        </span>
        <span class="clip__verdict" role="group" :aria-label="t('clipReview.verdictFor', { name: clip.name })">
          <button type="button" class="verdict verdict--ok" :aria-pressed="markOf(clip)?.verdict === 'ok'" @click="setVerdict(clip, 'ok')">
            <span aria-hidden="true">✓</span> {{ t('clipReview.ok') }}
          </button>
          <button type="button" class="verdict verdict--wrong" :aria-pressed="markOf(clip)?.verdict === 'wrong'" @click="setVerdict(clip, 'wrong')">
            <span aria-hidden="true">✗</span> {{ t('clipReview.wrong') }}
          </button>
        </span>
        <!-- An earlier review (Stage 6.5.4): marked wrong and not changed since, or approved (Show everything). -->
        <span v-if="earlierOf(clip)" class="clip__earlier">
          <template v-if="earlierOf(clip)!.verdict === 'wrong'">{{ t('clipReview.shown.earlierWrong', { date: day(earlierOf(clip)!.at), note: earlierOf(clip)!.note || t('clipReview.notes.noNote') }) }}</template>
          <template v-else>{{ t('clipReview.shown.earlierOk', { date: day(earlierOf(clip)!.at) }) }}</template>
        </span>
        <span v-if="markOf(clip)?.verdict === 'wrong'" class="clip__note">
          <label :for="noteId(clip)">{{ t('clipReview.whatsWrong') }}</label>
          <input
            :id="noteId(clip)"
            class="text-input"
            type="text"
            :value="markOf(clip)?.note"
            :placeholder="t('clipReview.notePlaceholder')"
            @input="setNote(clip, ($event.target as HTMLInputElement).value)"
          >
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.clip__earlier {
  grid-column: 1 / -1;
  color: var(--muted);
  font-size: $text-sm;
}

.clips {
  display: grid;
  gap: $space-3;

  &__head {
    display: grid;
    gap: $space-2;

    h3,
    p {
      margin: 0;
    }
  }

  &__title--hidden {
    @include visually-hidden;
  }

  &__count {
    color: var(--muted);
  }

  &__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-3 $space-4;
  }

  &__filter {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    cursor: pointer;

    input {
      width: 1.25rem;
      height: 1.25rem;
    }
  }

  &__list {
    display: grid;
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

// Play, then what it is, then the verdict; the note drops below on its own row. On a phone the verdict
// buttons wrap under the name.
.clip {
  @include surface;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: $space-2 $space-3;
  padding: $space-2 $space-3;
  border-left-width: 4px;

  &.is-playing {
    border-left-color: var(--accent);
  }

  &.is-ok {
    border-left-color: var(--good);
  }

  &.is-wrong {
    border-left-color: var(--bad);
  }

  @include below($breakpoint-md) {
    grid-template-columns: auto minmax(0, 1fr);

    .clip__verdict {
      grid-column: 1 / -1;
    }
  }

  &__play {
    display: inline-grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;

    &:focus-visible {
      @include focus-ring;
    }
  }

  &__what {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 $space-3;
  }

  &__written {
    font-size: $text-xl;
    line-height: 1.4;
  }

  &__name {
    font-weight: 700;
  }

  &__text {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__verdict {
    display: flex;
    gap: $space-2;
  }

  &__note {
    display: grid;
    grid-column: 1 / -1;
    gap: $space-1;

    .text-input {
      justify-self: stretch;
    }
  }
}

.verdict {
  min-height: 44px;
  padding: $space-1 $space-3;
  border: 2px solid var(--line);
  border-radius: $radius-control;
  background: var(--surface);
  color: var(--ink);
  font-weight: 700;
  cursor: pointer;

  &:focus-visible {
    @include focus-ring;
  }

  &--ok[aria-pressed='true'] {
    border-color: var(--good);
    background: var(--good);
    color: var(--on-accent);
  }

  &--wrong[aria-pressed='true'] {
    border-color: var(--bad);
    background: var(--bad);
    color: var(--on-accent);
  }
}
</style>
