<script setup lang="ts">
import type { Finger, FingerName, Hand } from '~/utils/fingers'

// Two hands, palms down, with the finger(s) to use filled in, and the same in words below
// ("Left index finger"), so the picture is never the only way to tell.
const props = defineProps<{
  fingers: readonly Finger[]
  /** Words in place of the finger names, when listing them all would be too long (all eight on the home row). */
  caption?: string
  /**
   * With no finger to show: the hands as a key to the keyboard's colours (each finger in its colour, none lit),
   * so a learner who looks at a key can tell its finger (Typing Dojo's Keyboard only stage).
   */
  legend?: boolean
}>()
const { t } = useI18n()

// One hand drawn left-to-right as the left hand; the right hand is its mirror image.
const SHAPES: { finger: FingerName, x: number, y: number, h: number, rotate?: number }[] = [
  { finger: 'pinky', x: 4, y: 24, h: 34 },
  { finger: 'ring', x: 25, y: 12, h: 46 },
  { finger: 'middle', x: 46, y: 6, h: 52 },
  { finger: 'index', x: 67, y: 14, h: 44 },
  { finger: 'thumb', x: 84, y: 42, h: 34, rotate: 42 },
]

const isActive = (hand: Hand, finger: FingerName) => props.fingers.some(f => f.hand === hand && f.finger === finger)

const words = computed(() => props.caption ?? (props.legend && !props.fingers.length ? t('fingers.legend') : props.fingers
  .map(f => t('fingers.one', { hand: t(`fingers.${f.hand}`), finger: t(`fingers.${f.finger}`) }))
  .join(` ${t('fingers.and')} `)))
</script>

<template>
  <figure v-if="fingers.length || legend" class="hands">
    <svg viewBox="-4 0 244 92" class="hands__svg" aria-hidden="true" focusable="false">
      <g v-for="hand in (['left', 'right'] as const)" :key="hand" :transform="hand === 'right' ? 'translate(236 0) scale(-1 1)' : undefined">
        <rect x="2" y="50" width="94" height="38" rx="16" class="hands__palm" />
        <rect
          v-for="s in SHAPES"
          :key="s.finger"
          :x="s.x"
          :y="s.y"
          width="19"
          :height="s.h"
          rx="9.5"
          class="hands__finger"
          :class="[`hands__finger--${s.finger}`, { 'is-active': isActive(hand, s.finger) }]"
          :transform="s.rotate ? `rotate(${s.rotate} ${s.x + 9.5} ${s.y + s.h})` : undefined"
        />
      </g>
    </svg>
    <figcaption class="hands__label">{{ words }}</figcaption>
  </figure>
</template>

<style scoped lang="scss">
.hands {
  display: grid;
  justify-items: center;
  gap: $space-1;
  margin: 0;

  &__svg {
    width: min(100%, 13rem);
    height: auto;

    // Short screens (an iPhone SE in Safari): a smaller picture, so the keyboard and Start still fit.
    @media (max-height: 640px) {
      width: min(100%, 10rem);
    }
  }

  &__palm,
  &__finger {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 2;
  }

  &__finger {
    &--pinky { fill: var(--finger-pinky); }
    &--ring { fill: var(--finger-ring); }
    &--middle { fill: var(--finger-middle); }
    &--index { fill: var(--finger-index); }

    // The finger to use: the deeper shade of its own colour, as on the key it presses.
    &.is-active {
      stroke: var(--ink);
      stroke-width: 3;
    }

    &--pinky.is-active { fill: var(--finger-pinky-strong); }
    &--ring.is-active { fill: var(--finger-ring-strong); }
    &--middle.is-active { fill: var(--finger-middle-strong); }
    &--index.is-active { fill: var(--finger-index-strong); }
    &--thumb.is-active { fill: var(--accent); }
  }

  &__label {
    font-weight: 600;
    font-size: $text-sm;
  }
}
</style>
