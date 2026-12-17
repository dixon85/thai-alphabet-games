<script setup lang="ts">
import { owner } from '#content/owner'
import type { ReviewSubmission } from '#shared/utils/reviewReport'
import type { ReviewPage } from '~/utils/clipReview'

// The end of a review page (Stage 6.5.4: sent, not copied). The reviewer's name, anything else to say, and Send:
// the marks go to the site's own Worker (POST /api/review), saved as one entry per send. Before every clip is
// marked it reads "Send what I've done so far", so a long review can be sent in parts; marks stay on this device
// either way, to carry on later. If sending fails, the notes can still be copied or emailed. Clearing this
// page's marks takes two presses, without a browser dialog. Each page sends and clears only its own.
const props = defineProps<{ page: ReviewPage, notes: string, keys: readonly string[], step: number }>()
const { t, locale } = useI18n()
const config = useRuntimeConfig()
const { state, setComment, clear } = useClipReview()
const nameId = useId()

const marked = computed(() => props.keys.filter(k => state.value.marks[k]).length)
const partial = computed(() => marked.value < props.keys.length)
const status = ref<'idle' | 'sending' | 'failed' | 'needName'>('idle')
const lastSent = computed(() => state.value.lastSent[props.page])
const when = (iso: string) => new Date(iso).toLocaleString(locale.value, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

async function send() {
  if (status.value === 'sending') return
  if (!state.value.reviewer.trim()) {
    status.value = 'needName'
    document.getElementById(nameId)?.focus()
    return
  }
  status.value = 'sending'
  const body: ReviewSubmission = {
    kind: props.page,
    reviewer: state.value.reviewer.trim(),
    partial: partial.value,
    marks: props.keys.flatMap((key) => {
      const mark = state.value.marks[key]
      return mark ? [{ key, verdict: mark.verdict, note: mark.note.trim() }] : []
    }),
    comment: (state.value.comments[props.page] ?? '').trim(),
    favourite: props.page === 'voices' ? state.value.favourite : null,
    total: props.keys.length,
    appVersion: config.public.appVersion,
  }
  try {
    const res = await fetch('/api/review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) throw new Error(String(res.status))
    const { id } = await res.json() as { id: string }
    state.value.lastSent = { ...state.value.lastSent, [props.page]: { at: new Date().toISOString(), ref: id.slice(0, 8) } }
    status.value = 'idle'
  }
  catch {
    status.value = 'failed'
  }
}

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
const mailHref = computed(() => `mailto:${owner.email}?subject=${encodeURIComponent(t('clipReview.send.mailSubject'))}&body=${encodeURIComponent(props.notes.slice(0, 1500))}`)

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
    <label class="review-send__field" :for="nameId">{{ t('clipReview.send.name') }}</label>
    <input
      :id="nameId"
      v-model="state.reviewer"
      class="text-input review-send__name"
      type="text"
      autocomplete="name"
      maxlength="100"
      :aria-invalid="status === 'needName' || undefined"
      :aria-describedby="status === 'needName' ? 'review-need-name' : undefined"
    >
    <label class="review-send__field">
      {{ t('clipReview.send.comment') }}
      <textarea class="text-input" rows="3" :value="state.comments[page] ?? ''" @input="setComment(page, ($event.target as HTMLTextAreaElement).value)" />
    </label>
    <p class="review-send__progress">{{ t('clipReview.send.progress', { marked, total: keys.length }) }}</p>
    <div class="review-send__actions">
      <button type="button" class="btn btn--primary" :disabled="status === 'sending'" @click="send">
        {{ status === 'sending' ? t('clipReview.send.sending') : partial ? t('clipReview.send.sendSoFar') : t('clipReview.send.send') }}
      </button>
      <button type="button" class="btn" :aria-describedby="confirmingClear ? 'clear-warning' : undefined" @click="onClear">
        {{ confirmingClear ? t('clipReview.send.clearConfirm') : t('clipReview.send.clear') }}
      </button>
    </div>
    <p role="status" class="review-send__status">
      <template v-if="status === 'idle' && lastSent">{{ t('clipReview.send.sent', { when: when(lastSent.at), ref: lastSent.ref }) }}</template>
    </p>
    <p v-if="status === 'needName'" id="review-need-name" class="review-send__warning" role="alert">{{ t('clipReview.send.needName') }}</p>
    <p v-if="confirmingClear" id="clear-warning" class="review-send__warning">{{ t('clipReview.send.clearWarning') }}</p>

    <div v-if="status === 'failed'" class="review-send__failed" role="alert">
      <p class="review-send__warning">{{ t('clipReview.send.failed') }}</p>
      <div class="review-send__actions">
        <button type="button" class="btn" @click="copyNotes">{{ t('clipReview.send.copy') }}</button>
        <a class="btn" :href="mailHref">{{ t('clipReview.send.email') }}</a>
      </div>
      <p role="status">
        <template v-if="copyStatus === 'copied'">{{ t('clipReview.send.copied') }}</template>
        <template v-else-if="copyStatus === 'failed'">{{ t('clipReview.send.copyFailed') }}</template>
      </p>
    </div>

    <details class="review-send__preview">
      <summary>{{ t('clipReview.send.preview') }}</summary>
      <textarea ref="notesBox" class="text-input review-send__notes" :value="notes" rows="8" readonly :aria-label="t('clipReview.send.preview')" />
    </details>
  </section>
</template>

<style scoped lang="scss">
.review-send {
  display: grid;
  gap: $space-3;

  p {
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

  &__name {
    max-width: 24rem;
  }

  &__notes {
    width: 100%;
    margin-top: $space-2;
    font-family: ui-monospace, monospace;
    font-size: $text-sm;
  }

  &__preview summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    cursor: pointer;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
  }

  &__failed {
    display: grid;
    gap: $space-2;
  }

  &__warning {
    color: var(--bad);
    font-weight: 700;
  }
}
</style>
