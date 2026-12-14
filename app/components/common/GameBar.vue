<script setup lang="ts">
// Report a problem (Stage 6.5, trial builds): a flag before the bar's own buttons, naming the step it was sent
// from. Left out of a full or wrapping bar, which has no room; the report can be sent after the round.
const feedbackOn = useFeedbackOn()
// The slim bar at the top of every game, lesson step and the placement check: the title on the left, the
// progress straight after it, any scores, and the buttons (Pause, ×) at the far end. One component, so the
// three can't drift apart again (the lesson bar once centred its title and put "5/6" by the ×).
const props = defineProps<{
  /** "Sound Quiz", "Set 1 · ข", "Check where to start · Set 1". */
  title: string
  /** A shorter title for narrow bars ("Check · Set 1"). Without one, a long title is cut with "…". */
  titleShort?: string
  /** The page's h1 already names it for screen readers (a game's name), so the title is visual only. */
  titleHidden?: boolean
  /** "3/7", with a spoken version ("Step 3 of 7") for screen readers; or a game's own "2 of 5". */
  progress?: { short: string, long?: string }
  /** Scores: `text` is what's seen ("✓ 2", "24 wpm"), `label` what's read out ("2 right"). */
  stats?: readonly { text: string, label: string }[]
  /** A full bar (Letter Rain's three scores) drops the title below 400px. */
  busy?: boolean
  /** The buttons are a question ("Leave this round?"), so the bar may wrap. */
  wrap?: boolean
}>()
</script>

<template>
  <div class="bar" :class="{ 'bar--busy': busy, 'bar--wrap': wrap }">
    <span class="bar__title" :aria-hidden="titleHidden || undefined">
      <span :class="{ 'bar__long': titleShort }">{{ title }}</span>
      <span v-if="titleShort" class="bar__short" aria-hidden="true">{{ titleShort }}</span>
    </span>
    <span v-if="progress" class="bar__progress">
      <span :aria-hidden="progress.long ? 'true' : undefined">{{ progress.short }}</span>
      <span v-if="progress.long" class="visually-hidden">{{ progress.long }}</span>
    </span>
    <span v-for="(s, i) in stats ?? []" :key="i" class="bar__stat">
      <span aria-hidden="true">{{ s.text }}</span>
      <span class="visually-hidden">{{ s.label }}</span>
    </span>
    <span v-if="$slots.default || (feedbackOn && !busy && !wrap)" class="bar__end">
      <FeedbackButton v-if="feedbackOn && !busy && !wrap" variant="bar" :where="props.progress ? `${props.title} ${props.progress.short}` : props.title" />
      <slot />
    </span>
  </div>
</template>

<style scoped lang="scss">
.bar {
  container: game-bar / inline-size;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: $space-2 $space-3;
  justify-self: stretch;
  width: 100%;
  min-height: 44px;
  // Up to the box's top edge, with the same space above and below, so the title and buttons sit centred
  // between the edge and the rule (the box sets --stage-pad-top at each size).
  margin-top: calc(var(--bar-inset, #{$space-1}) - var(--stage-pad-top, #{$space-3}));
  padding-block: 0 var(--bar-inset, #{$space-1});
  border-bottom: 1px solid var(--line);
  text-align: start;

  &--wrap {
    flex-wrap: wrap;
  }

  &__title {
    overflow: hidden;
    min-width: 0;
    font-family: $font-display;
    font-size: $text-lg;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // The short title takes over when the long one wouldn't fit beside the progress and ×
  // ("Check where to start · Vowel set A" needs about 470px of bar).
  &__short {
    display: none;
  }

  &__progress,
  &__stat {
    flex: none;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__progress {
    color: var(--muted);
    font-weight: 700;
  }

  &__stat {
    font-weight: 700;
  }

  &__end {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-1;
    margin-inline-start: auto;
  }
}

// Container queries look at an ancestor, so these rules sit on the bar's children.
@container game-bar (width < 470px) {
  .bar__long {
    display: none;
  }

  .bar__short {
    display: inline;
  }
}

// The smallest phones (a 270px bar at 320px wide): a size smaller, so "Check · Vowel set A" and
// "Vowel set A · เอือะ" still fit.
@container game-bar (width < 300px) {
  .bar__title {
    font-size: $text-base;
  }
}

.bar--busy .bar__title {
  @include below(400px) {
    display: none;
  }
}
</style>
