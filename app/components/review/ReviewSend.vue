<script setup lang="ts">
import type { ReviewPage } from '~/utils/clipReview'

// The end of a review page: anything else to say, the notes as they'll be sent, Copy my notes, and clearing
// this page's marks (two presses, without a browser dialog). Each page sends and clears only its own.
const props = defineProps<{ page: ReviewPage, notes: string, keys: readonly string[], step: number }>()
const { t } = useI18n()
const { state, setComment, clear } = useClipReview()

const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
const notesBox = useTemplateRef<HTMLTextAreaElement>('notesBox')
async function copyNotes() {
  try {
    await navigator.clipboard.writeText(props.notes)
    copyStatus.value = 'copied'
  }
  catch {
    // Clipboard blocked: select the text so a long-press or Ctrl+C copies it.
    notesBox.value?.select()
    copyStatus.value = 'failed'
  }
}
watch(() => props.notes, () => (copyStatus.value = 'idle'))

const confirmingClear = ref(false)
function onClear() {
  if (!confirmingClear.value) {
    confirmingClear.value = true
    return
  }
  clear(props.page, props.keys)
  confirmingClear.value = false
}
</script>

<template>
  <section class="review-send" aria-labelledby="send-title">
    <h2 id="send-title">{{ t('clipReview.send.heading', { n: step }) }}</h2>
    <label class="review-send__field">
      {{ t('clipReview.send.comment') }}
      <textarea class="text-input" rows="3" :value="state.comments[page] ?? ''" @input="setComment(page, ($event.target as HTMLTextAreaElement).value)" />
    </label>
    <label class="review-send__field">
      {{ t('clipReview.send.preview') }}
      <textarea ref="notesBox" class="text-input review-send__notes" :value="notes" rows="8" readonly />
    </label>
    <div class="review-send__actions">
      <button type="button" class="btn btn--primary" @click="copyNotes">{{ t('clipReview.send.copy') }}</button>
      <button type="button" class="btn" :aria-describedby="confirmingClear ? 'clear-warning' : undefined" @click="onClear">
        {{ confirmingClear ? t('clipReview.send.clearConfirm') : t('clipReview.send.clear') }}
      </button>
    </div>
    <p role="status" class="review-send__status">
      <template v-if="copyStatus === 'copied'">{{ t('clipReview.send.copied') }}</template>
      <template v-else-if="copyStatus === 'failed'">{{ t('clipReview.send.copyFailed') }}</template>
    </p>
    <p v-if="confirmingClear" id="clear-warning" class="review-send__warning">{{ t('clipReview.send.clearWarning') }}</p>
  </section>
</template>

<style scoped lang="scss">
.review-send {
  display: grid;
  gap: $space-4;

  > h2,
  > p {
    margin: 0;
  }

  &__field {
    display: grid;
    gap: $space-1;
    font-weight: 700;

    .text-input {
      justify-self: stretch;
      font-weight: 400;
    }
  }

  &__notes {
    font-family: ui-monospace, monospace;
    font-size: $text-sm;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
  }

  &__warning {
    color: var(--bad);
    font-weight: 700;
  }
}
</style>
