<script setup lang="ts">
import { lessonContextKey } from '~/utils/lessonContext'
import type { Attempt } from '#shared/types/progress'
import { itemLabel } from '~/utils/itemLabel'
import { gameFrameKey } from '~/utils/gameFrame'
// End-of-round summary shared by every game: the headline result, the best so far, and Play again.
const props = defineProps<{
  /** e.g. "8 of 10 correct" */
  headline: string
  /** Extra line, e.g. accuracy or a tip. */
  detail?: string
  isBest?: boolean
  bestText?: string
  /** The difficulty this round was played at, for "New best on Hard". */
  levelLabel?: string
  /** Hide Play again (lesson mode moves on instead). */
  hideAgain?: boolean
  againLabel?: string
  /** This round's answers, listed per item in a collapsed section. */
  attempts?: readonly Pick<Attempt, 'itemId' | 'correct'>[]
}>()

const emit = defineEmits<{ again: [] }>()

// Each item's answers, mistakes first, folded away under "See each answer" so the result stays short.
const answers = computed(() => {
  const byItem = new Map<string, { right: number, total: number }>()
  for (const a of props.attempts ?? []) {
    const row = byItem.get(a.itemId) ?? { right: 0, total: 0 }
    row.total += 1
    if (a.correct) row.right += 1
    byItem.set(a.itemId, row)
  }
  return [...byItem].map(([id, r]) => ({ id, ...itemLabel(id), ...r, ok: r.right === r.total }))
    .sort((a, b) => Number(a.ok) - Number(b.ok))
})
const { t } = useI18n()
const frame = inject(gameFrameKey, null)
// In a lesson or set practice, the results row holds the lesson's Continue (any key, centred) instead.
const lesson = inject(lessonContextKey, null)
const canChange = computed(() => !props.hideAgain && !!frame?.hasOptions())
const heading = ref<HTMLElement | null>(null)

// Move focus to the result so keyboard and screen-reader users land on it.
onMounted(() => heading.value?.focus())
// Play again starts a new round at the top of the game.
function again() {
  emit('again')
  void nextTick(() => frame?.toBoard())
}
useEnterKey(again, () => !props.hideAgain)

// Every column is as wide as the longest answer, so no name wraps onto two lines; the grid then fits as
// many of those columns as the width allows. Measured when the list opens (closed, it has no layout).
const list = ref<HTMLUListElement | null>(null)
const columnWidth = ref<number | null>(null)
function measure(event: Event) {
  if (!(event.target as HTMLDetailsElement).open || !list.value) return
  let widest = 0
  for (const li of list.value.children) {
    const gap = Number.parseFloat(getComputedStyle(li).columnGap) || 0
    const parts = [...li.children].filter(el => getComputedStyle(el).position !== 'absolute')
    const width = parts.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0) + gap * Math.max(0, parts.length - 1)
    widest = Math.max(widest, width)
  }
  columnWidth.value = Math.ceil(widest) + 1
}
</script>

<template>
  <section class="result" aria-live="polite">
    <h2 ref="heading" tabindex="-1" class="result__headline">{{ headline }}</h2>
    <p v-if="detail" class="result__detail">{{ detail }}</p>
    <p v-if="isBest" class="result__best"><span aria-hidden="true">★</span> {{ levelLabel ? t('gameUi.newBestAt', { level: levelLabel }) : t('gameUi.newBest') }}</p>
    <p v-else-if="bestText" class="result__detail">{{ bestText }}</p>
    <slot />
    <details v-if="answers.length" class="result__answers" @toggle="measure">
      <summary>{{ t('gameUi.seeAnswers') }}</summary>
      <ul ref="list" :style="columnWidth ? { '--answer-col': `${columnWidth}px` } : undefined">
        <li v-for="a in answers" :key="a.id" :class="a.ok ? 'is-right' : 'is-wrong'">
          <span class="result__mark" aria-hidden="true">{{ a.ok ? '✓' : '✗' }}</span>
          <ThaiText>{{ a.thai }}</ThaiText>
          <span>{{ a.roman }}</span>
          <span class="visually-hidden">{{ a.ok ? t('common.correct') : t('common.wrong') }}</span>
          <span v-if="a.total > 1" class="result__count">{{ a.right }}/{{ a.total }}</span>
        </li>
      </ul>
    </details>
    <p v-if="lesson" class="result__actions">
      <NextButton :label="lesson.continueLabel.value" @next="lesson.next()" />
    </p>
    <p v-else-if="!hideAgain" class="result__actions">
      <button type="button" class="btn btn--primary" @click="again">{{ againLabel ?? t('gameUi.playAgain') }}</button>
      <button v-if="canChange" type="button" class="btn" @click="frame?.changeOptions()">{{ t('gameUi.changeOptions') }}</button>
    </p>
  </section>
</template>

<style scoped lang="scss">
.result {
  display: grid;
  justify-items: center;
  // The stage centres its children, which would shrink the result to its buttons' width and squeeze the
  // answer list; take the full width instead (capped so long lists stay easy to scan).
  width: 100%;
  max-width: 48rem;
  gap: $space-2;
  text-align: center;

  &__headline {
    margin: 0;
    font-size: $text-2xl;

    &:focus {
      outline: none;
    }
  }

  &__detail {
    margin: 0;
    color: var(--muted);
  }

  &__answers {
    width: 100%;
    text-align: start;

    summary {
      min-height: 44px;
      padding-block: $space-2;
      text-align: center;
      cursor: pointer;
    }

    ul {
      display: grid;
      // One column when even the longest answer is wider than the screen; then it may wrap.
      grid-template-columns: repeat(auto-fill, minmax(min(var(--answer-col, 9rem), 100%), 1fr));
      gap: $space-1 $space-4;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: $space-2;

      > * {
        white-space: nowrap;
      }
    }

    .is-wrong .result__mark { color: var(--bad); }
    .is-right .result__mark { color: var(--good); }
  }

  &__count {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
    margin: $space-2 0 0;
  }

  &__best {
    margin: 0;
    font-weight: 700;
    color: var(--accent);
  }
}
</style>
