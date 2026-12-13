<script setup lang="ts">
import { letterByChar } from '#content/letters'
import { KEDMANEE_ROWS, charForKey, keyForChar, type KedmaneeKey } from '~/utils/kedmanee'
import { fingerClass, shiftFor } from '~/utils/fingers'
import { displayChar } from '~/utils/thaiText'

// The on-screen Thai Kedmanee keyboard.
// - interactive: keys are buttons that emit `press` (for touch and pointer users; physical keys are handled by the game).
// - display: a picture of the keyboard with the `next` key marked (e.g. on a letter card).
// Below 360 px, interactive mode switches to a two-step picker (row, then key) so every target is at least 44 px.
const props = withDefaults(defineProps<{
  /** The character to mark as the next key to press. */
  next?: string | null
  /** More characters to mark the same way as the next key (Keyboard basics: both bumps, ด and ◌่). */
  marks?: readonly string[]
  /**
   * Characters whose keys are filled in the deeper shade of their finger, without the next key's thick
   * outline, so a row of neighbouring keys can be shown together (the home row's resting keys).
   */
  rest?: readonly string[]
  interactive?: boolean
  /**
   * On touch screens, fix the keyboard to the bottom of the screen within thumb reach (games).
   * The page gets matching bottom padding through --dock-h so nothing hides behind it.
   */
  dock?: boolean
  /** Tint each key by the finger that presses it (finger guide). */
  fingers?: boolean
  /** Show a Backspace key (Typing Dojo Expert, where mistakes must be deleted). */
  backspace?: boolean
}>(), { next: null, marks: () => [], rest: () => [], interactive: true, dock: false, fingers: false, backspace: false })

const emit = defineEmits<{ press: [char: string], backspace: [] }>()
const { t } = useI18n()
// Key names as printed on the learner's own keyboard (US/UK until known).
const { label: keyLabelFor } = useKeyLabels()
const fingerOf = (code: string) => (props.fingers ? fingerClass(code) : undefined)

// Each row as drawn: the Kedmanee keys plus Shift, and on wide keyboards the edge keys of a real keyboard
// (Tab, Caps Lock, Enter, Backspace), greyed, so every row is 15 keys wide and the finger columns slant as
// they do under the learner's hands. `units` are quarter-key widths, used only by the wide layout.
type Cell
  = | { kind: 'key', key: KedmaneeKey, units: number }
    | { kind: 'shift', code: 'ShiftLeft' | 'ShiftRight', units: number }
    | { kind: 'edge', code: 'Tab' | 'CapsLock' | 'Enter' | 'Backspace', units: number }
const ROW_EDGES: { start?: Cell, end?: Cell }[] = [
  { end: { kind: 'edge', code: 'Backspace', units: 8 } },
  { start: { kind: 'edge', code: 'Tab', units: 6 } },
  { start: { kind: 'edge', code: 'CapsLock', units: 7 }, end: { kind: 'edge', code: 'Enter', units: 9 } },
  { start: { kind: 'shift', code: 'ShiftLeft', units: 9 }, end: { kind: 'shift', code: 'ShiftRight', units: 11 } },
]
const rows = KEDMANEE_ROWS.map((row, r): Cell[] => {
  const edges = ROW_EDGES[r] ?? {}
  const keys = row.map((key): Cell => ({ kind: 'key', key, units: key[0] === 'Backslash' ? 6 : 4 }))
  return [...(edges.start ? [edges.start] : []), ...keys, ...(edges.end ? [edges.end] : [])]
})
const EDGE_LABEL: Record<string, string> = { Tab: 'Tab', CapsLock: 'Caps', Enter: 'Enter', Backspace: '⌫' }

/**
 * Which Shift lights up for a shifted character: with the finger guide, only the one under the other
 * hand's little finger (as touch typists use it); otherwise both.
 */
function shiftIsNext(code: 'ShiftLeft' | 'ShiftRight'): boolean {
  if (!target.value?.shift) return false
  return !props.fingers || shiftFor(target.value.code) === code
}

const root = ref<HTMLElement | null>(null)
const docked = ref(false)
let dockObserver: ResizeObserver | null = null
onMounted(() => {
  if (!props.dock || !props.interactive || !window.matchMedia('(pointer: coarse)').matches) return
  docked.value = true
  document.documentElement.style.setProperty('--dock-gap', '8px')
  // The height comes from the ResizeObserver (once at the start, then on changes), not offsetHeight, which would
  // make the browser lay out the page early (see useHeaderHeight).
  if ('ResizeObserver' in window && root.value) {
    dockObserver = new ResizeObserver(([entry]) => {
      const height = Math.round(entry!.borderBoxSize?.[0]?.blockSize ?? entry!.contentRect.height)
      document.documentElement.style.setProperty('--dock-h', `${height}px`)
    })
    dockObserver.observe(root.value)
  }
})
onBeforeUnmount(() => {
  dockObserver?.disconnect()
  if (!docked.value) return
  document.documentElement.style.removeProperty('--dock-h')
  document.documentElement.style.removeProperty('--dock-gap')
})

const shift = ref(false)
const activeRow = ref<number | null>(null)

const target = computed(() => (props.next ? keyForChar(props.next) : undefined))
const codesOf = (chars: readonly string[]) => new Set(chars.map(c => keyForChar(c)?.code).filter((c): c is string => !!c))
const markCodes = computed(() => codesOf(props.marks))
const restCodes = computed(() => codesOf(props.rest))
const isNext = (code: string) => target.value?.code === code || markCodes.value.has(code)
// F and J carry the bumps that touch typists find without looking, as on every physical keyboard.
const BUMPS = new Set(['KeyF', 'KeyJ'])
const targetRow = computed(() => {
  const code = target.value?.code
  if (!code) return -1
  if (code === 'Space') return KEDMANEE_ROWS.length
  return KEDMANEE_ROWS.findIndex(row => row.some(k => k[0] === code))
})

function classOf(char: string): string | undefined {
  const cls = letterByChar.get(char)?.class
  return cls ? `key--${cls}` : undefined
}

function charOf(key: KedmaneeKey): string {
  return shift.value ? key[2] : key[1]
}

function ariaFor(key: KedmaneeKey): string {
  const char = charOf(key)
  const name = keyLabelFor(key[0], key[3])
  return shift.value
    ? t('keyboard.pressKeyShift', { char, key: name })
    : t('keyboard.pressKey', { char, key: name })
}

function press(code: string) {
  const char = charForKey(code, shift.value)
  if (char === undefined) return
  emit('press', char)
  shift.value = false
}

function chooseRow(index: number) {
  if (index === KEDMANEE_ROWS.length) {
    emit('press', ' ')
    return
  }
  activeRow.value = index
}

const rowPreview = (row: readonly KedmaneeKey[]) => row.slice(0, 5).map(k => displayChar(k[1])).join(' ')
const pickerKeys = computed(() => (activeRow.value === null ? [] : KEDMANEE_ROWS[activeRow.value] ?? []))
const describeKey = (char: string) => {
  const key = keyForChar(char)
  if (!key) return displayChar(char)
  const name = keyLabelFor(key.code, key.label)
  return t('keyboard.pressKey', { char: displayChar(char), key: key.shift ? `${t('keyboard.shift')} + ${name}` : name })
}
const displayLabel = computed(() => {
  if (props.marks.length) return `${t('keyboard.label')}: ${props.marks.map(describeKey).join(` ${t('keyboard.and')} `)}`
  if (props.rest.length) return `${t('keyboard.label')}: ${t('keyboard.restKeys', { keys: props.rest.map(displayChar).join(' ') })}`
  if (!props.next || !target.value) return t('keyboard.label')
  const name = keyLabelFor(target.value.code, target.value.label)
  const key = target.value.shift ? `${t('keyboard.shift')} + ${name}` : name
  return `${t('keyboard.label')}: ${t('keyboard.pressKey', { char: props.next, key })}`
})
</script>

<template>
  <!-- Display mode: one picture, described in words. -->
  <div v-if="!interactive" class="kb kb--display" role="img" :aria-label="displayLabel">
    <div v-for="(row, r) in rows" :key="r" class="kb__row" :class="`kb__row--${r}`" aria-hidden="true">
      <template v-for="c in row" :key="c.kind === 'key' ? c.key[0] : c.code">
        <span v-if="c.kind === 'shift'" class="key key--wide key--mod" :class="[`key--u${c.units}`, fingerOf(c.code), { 'is-next': shiftIsNext(c.code) }]"><span class="key__mod-long">{{ t('keyboard.shift') }}</span><span class="key__mod-short" aria-hidden="true">⇧</span></span>
        <span v-else-if="c.kind === 'edge'" class="key key--edge key--mod" :class="[`key--u${c.units}`, fingerOf(c.code)]">{{ EDGE_LABEL[c.code] }}</span>
        <span
          v-else
          class="key"
          :class="[`key--u${c.units}`, classOf(c.key[1]), fingerOf(c.key[0]), { 'is-next': isNext(c.key[0]), 'is-rest': restCodes.has(c.key[0]) }]"
        >
          <span class="key__shift" lang="th">{{ displayChar(c.key[2]) }}</span>
          <span class="key__main" lang="th">{{ displayChar(c.key[1]) }}</span>
          <span class="key__label">{{ keyLabelFor(c.key[0], c.key[3]) }}</span>
          <span v-if="BUMPS.has(c.key[0])" class="key__bump" />
        </span>
      </template>
    </div>
  </div>

  <!-- Interactive mode -->
  <div v-else ref="root" class="kb kb--interactive" :class="{ 'kb--docked': docked }">
    <div class="kb__full" role="group" :aria-label="t('keyboard.label')">
      <div v-for="(row, r) in rows" :key="r" class="kb__row" :class="`kb__row--${r}`">
        <template v-for="c in row" :key="c.kind === 'key' ? c.key[0] : c.code">
          <button
            v-if="c.kind === 'shift'"
            type="button"
            class="key key--wide key--mod"
            :class="[`key--u${c.units}`, fingerOf(c.code), { 'is-next': shiftIsNext(c.code), 'is-latched': shift }]"
            :aria-pressed="shift"
            :aria-label="t('keyboard.shift')"
            @click="shift = !shift"
          >
            <span class="key__mod-long">{{ t('keyboard.shift') }}</span><span class="key__mod-short" aria-hidden="true">⇧</span>
          </button>
          <!-- On Expert, the Backspace in its real place works (wide keyboards; narrow ones have it beside Space). -->
          <button
            v-else-if="c.kind === 'edge' && c.code === 'Backspace' && backspace"
            type="button"
            class="key key--edge key--edge-live key--mod"
            :class="[`key--u${c.units}`, fingerOf(c.code)]"
            :aria-label="t('keyboard.backspace')"
            @click="emit('backspace')"
          >
            <span aria-hidden="true">⌫</span>
          </button>
          <span v-else-if="c.kind === 'edge'" class="key key--edge key--mod" :class="[`key--u${c.units}`, fingerOf(c.code)]" aria-hidden="true">{{ EDGE_LABEL[c.code] }}</span>
          <button
            v-else
            type="button"
            class="key"
            :class="[`key--u${c.units}`, classOf(c.key[1]), fingerOf(c.key[0]), { 'is-next': isNext(c.key[0]), 'is-rest': restCodes.has(c.key[0]) }]"
            :aria-label="ariaFor(c.key)"
            @click="press(c.key[0])"
          >
            <!-- The main character is the key's label, and its name starts with it (WCAG 2.5.3 Label in Name).
                 The shifted character and the physical key are hints, drawn by CSS (data-text) rather than as
                 text, so they aren't read as part of the label. -->
            <span class="key__shift" lang="th" aria-hidden="true" :data-text="displayChar(c.key[2])" />
            <span class="key__main" lang="th" aria-hidden="true">{{ displayChar(charOf(c.key)) }}</span>
            <span class="key__label" aria-hidden="true" :data-text="keyLabelFor(c.key[0], c.key[3])" />
            <span v-if="BUMPS.has(c.key[0])" class="key__bump" aria-hidden="true" />
          </button>
        </template>
      </div>
      <div class="kb__row kb__row--space">
        <button type="button" class="key key--space" :class="{ 'is-next': target?.code === 'Space' }" @click="press('Space')">
          {{ t('keyboard.space') }}
        </button>
        <button v-if="backspace" type="button" class="key key--mod key--backspace" :aria-label="t('keyboard.backspace')" @click="emit('backspace')">
          <span aria-hidden="true">⌫</span>
        </button>
      </div>
    </div>

    <!-- Two-step picker for screens under 360 px -->
    <div class="kb__picker">
      <div v-if="activeRow === null" class="picker__rows" role="group" :aria-label="t('keyboard.chooseRow')">
        <button
          v-for="(row, r) in KEDMANEE_ROWS"
          :key="r"
          type="button"
          class="picker__row"
          :class="{ 'is-next': targetRow === r }"
          @click="chooseRow(r)"
        >
          <span>{{ t(`keyboard.rows[${r}]`) }}</span>
          <span lang="th" aria-hidden="true">{{ rowPreview(row) }}</span>
        </button>
        <button type="button" class="picker__row" :class="{ 'is-next': targetRow === KEDMANEE_ROWS.length }" @click="chooseRow(KEDMANEE_ROWS.length)">
          {{ t('keyboard.space') }}
        </button>
        <button v-if="backspace" type="button" class="picker__row" @click="emit('backspace')">
          {{ t('keyboard.backspace') }} <span aria-hidden="true">⌫</span>
        </button>
      </div>
      <div v-else class="picker__keys">
        <div class="picker__bar">
          <button type="button" class="btn" @click="activeRow = null">{{ t('keyboard.back') }}</button>
          <button type="button" class="btn" :aria-pressed="shift" :class="{ 'is-next': target?.shift }" @click="shift = !shift">
            {{ t('keyboard.shift') }}
          </button>
        </div>
        <div class="picker__grid" role="group" :aria-label="t(`keyboard.rows[${activeRow}]`)">
          <button
            v-for="k in pickerKeys"
            :key="k[0]"
            type="button"
            class="key key--picker"
            :class="[classOf(charOf(k)), fingerOf(k[0]), { 'is-next': target?.code === k[0] }]"
            :aria-label="ariaFor(k)"
            @click="press(k[0])"
          >
            <span class="key__main" lang="th" aria-hidden="true">{{ displayChar(charOf(k)) }}</span>
            <span class="key__label" aria-hidden="true" :data-text="keyLabelFor(k[0], k[3])" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.kb {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  width: 100%;
  max-width: 54rem;
  margin-inline: auto;
  user-select: none;

  &__full {
    display: flex;
    flex-direction: column;
    gap: $space-1;
  }

  &__row {
    display: flex;
    gap: $space-1;

    // Stagger like a physical keyboard.
    &--2 { padding-inline-start: 4%; }
  }

  // The wide layout's edge keys (Tab, Caps, Enter, Backspace) only exist there.
  .key--edge { display: none; }

  &__picker {
    display: none;
  }

  &--interactive {
    @include below($breakpoint-sm) {
      .kb__full { display: none; }
      .kb__picker { display: block; }
    }
  }
}

.key {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  height: 3.25rem;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  border-bottom-width: 4px;
  border-radius: $radius-control;
  background: var(--surface);
  color: var(--ink);
  line-height: 1;

  @at-root button#{&} {
    cursor: pointer;

    &:active {
      transform: translateY(2px);
    }
  }

  &--mid { border-bottom-color: var(--mid); }
  &--high { border-bottom-color: var(--high); }
  &--low { border-bottom-color: var(--low); }

  &--wide { flex-grow: 1.6; }
  &--mod { font-size: $text-sm; font-weight: 600; }
  &--space { flex-grow: 1; max-width: 60%; margin-inline: auto; }
  &--backspace { flex: 0 0 auto; min-width: 4rem; font-size: 1.25rem; }

  // Finger guide: a tint per finger, mirrored on both hands (the class colour stays on the bottom edge).
  &.finger--pinky { background: var(--finger-pinky); }
  &.finger--ring { background: var(--finger-ring); }
  &.finger--middle { background: var(--finger-middle); }
  &.finger--index { background: var(--finger-index); }

  &__main {
    font-size: 1.35rem;
    font-weight: 600;
  }

  // Hints on the keys you press, drawn from data-text (see the template); the picture of a keyboard keeps text.
  &__shift[data-text]::before,
  &__label[data-text]::before {
    content: attr(data-text);
  }

  &__shift {
    position: absolute;
    top: 3px;
    left: 5px;
    font-size: 0.75rem;
    color: var(--muted);
  }

  // Below 420 px the Shift keys show ⇧ so the word never spills out of the key.
  &__mod-short { display: none; }

  @include below(420px) {
    &__mod-long { display: none; }
    &__mod-short { display: inline; font-size: 1.1rem; }
  }

  &__label {
    position: absolute;
    right: 5px;
    bottom: 2px;
    font-family: $font-display;
    font-size: 0.65rem;
    color: var(--muted);
  }

  // The bump on F and J: a short raised line near the bottom edge, in the key's own text colour.
  &__bump {
    position: absolute;
    bottom: 3px;
    left: 50%;
    width: 0.75rem;
    height: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.6;
    transform: translateX(-50%);
  }

  &.is-latched {
    background: var(--ink);
    color: var(--surface);
  }

  &.is-next {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
    outline: 3px solid var(--ink);
    outline-offset: 1px;

    .key__shift,
    .key__label {
      color: var(--on-accent);
    }
  }

  // With the finger guide, the next key is a deeper shade of its finger's colour (matching the finger in
  // the hands picture) instead of the accent. The outline stays, so it never relies on colour.
  &.is-next.finger--pinky { background: var(--finger-pinky-strong); }
  &.is-next.finger--ring { background: var(--finger-ring-strong); }
  &.is-next.finger--middle { background: var(--finger-middle-strong); }
  &.is-next.finger--index { background: var(--finger-index-strong); }

  // Resting keys: the deeper shade only, with the normal border, so neighbouring keys don't overlap.
  &.is-rest.finger--pinky { background: var(--finger-pinky-strong); }
  &.is-rest.finger--ring { background: var(--finger-ring-strong); }
  &.is-rest.finger--middle { background: var(--finger-middle-strong); }
  &.is-rest.finger--index { background: var(--finger-index-strong); }

  &.is-rest:is(.finger--pinky, .finger--ring, .finger--middle, .finger--index) {
    color: var(--finger-on-strong);

    .key__shift,
    .key__label {
      color: var(--finger-on-strong);
    }
  }

  &.is-next:is(.finger--pinky, .finger--ring, .finger--middle, .finger--index) {
    border-color: var(--ink);
    color: var(--finger-on-strong);

    .key__shift,
    .key__label {
      color: var(--finger-on-strong);
    }
  }

  &--edge {
    color: var(--muted);
    border-style: dashed;
  }

  @include below($breakpoint-md) {
    height: 2.75rem;

    &__main { font-size: 1.05rem; }
    &__label { display: none; }
  }
}

.kb--docked {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  max-width: none;
  padding: $space-2 $space-2 calc(#{$space-2} + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--surface);
  box-shadow: 0 -6px 16px rgb(0 0 0 / 8%);
}

.kb--display .key {
  height: 2.5rem;

  .key__main { font-size: 1rem; }
  .key__shift { display: none; }
}

.picker {
  &__rows,
  &__grid {
    display: grid;
    gap: $space-2;
  }

  &__grid {
    grid-template-columns: repeat(4, minmax(44px, 1fr));
  }

  &__row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 48px;
    padding: $space-2 $space-3;
    border: 2px solid var(--line);
    border-radius: $radius-control;
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;

    &.is-next {
      border-color: var(--accent);
      outline: 3px solid var(--accent);
    }
  }

  &__bar {
    display: flex;
    justify-content: space-between;
    gap: $space-2;
    margin-bottom: $space-2;

    .is-next { outline: 3px solid var(--accent); }
  }
}

.key--picker {
  height: 52px;
}

// Short screens (an iPhone SE in Safari has 548 px): rows 44 px tall, closer together, so the picker doesn't
// overlap the game above it at 320 px wide (Stage 6.4). Still well above the 24 px minimum target.
@media (max-height: 640px) {
  .picker {
    &__rows {
      gap: $space-1;
    }

    &__row {
      min-height: 44px;
      padding-block: $space-1;
    }
  }
}

// Wide keyboards: real proportions. Every row is 15 keys (60 quarter-key units) wide, keys share one width,
// and the edge keys set each row's offset, so the finger columns slant exactly as on a physical keyboard.
// Decided by the keyboard's own width (container query): the tap keyboard needs 700px so keys stay
// above 44px for fingers; the letter card's small picture switches from 340px.
.kb {
  container-type: inline-size;
}

@mixin real-layout {
  .kb__row:not(.kb__row--space) {
    display: grid;
    grid-template-columns: repeat(60, minmax(0, 1fr));
    gap: 0;
    padding-inline-start: 0;
  }

  .kb__row:not(.kb__row--space) > .key {
    grid-column: span 4;
    margin-inline: 2px;
  }

  @each $u in (6, 7, 8, 9, 11) {
    .key--u#{$u} { grid-column: span $u !important; }
  }

  .key--edge { display: flex; }

  .kb__row--space {
    display: grid;
    grid-template-columns: repeat(60, minmax(0, 1fr));

    .key--space {
      grid-column: 16 / span 25;
      max-width: none;
      margin-inline: 2px;
    }

    // Backspace has its real place in the top row here.
    .key--backspace { display: none; }
  }
}

@container (min-width: 700px) {
  .kb--interactive { @include real-layout; }
}

@container (min-width: 340px) {
  .kb--display { @include real-layout; }
}
</style>
