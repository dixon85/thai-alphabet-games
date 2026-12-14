<script setup lang="ts">
import { owner } from '#content/owner'
import { FEEDBACK_LIMITS, FEEDBACK_TYPES, type FeedbackType } from '#shared/utils/feedback'
import { feedbackContextReader } from '~/utils/feedbackContext'

// The Report a problem form (Stage 6.5). The layout loads it only when it's opened (LazyFeedbackDialog). It sends
// the report to the site's own Worker (POST /api/feedback, shared/utils/feedback.ts), which saves it in Cloudflare
// KV. If that fails, the report can be copied or emailed instead, so nothing a tester wrote is lost.
const open = useFeedbackOpen()
const { t } = useI18n()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()
const messageId = useId()
const contactId = useId()
const shotId = useId()
const shotHintId = useId()

const context = feedbackContextReader()(open.value)
const type = ref<FeedbackType>('bug')
const message = ref('')
const contact = ref('')
const website = ref('')
const shot = ref<File | null>(null)
const state = ref<'editing' | 'sending' | 'sent' | 'failed'>('editing')
const problem = ref('')
const reference = ref('')
const copied = ref(false)

onMounted(() => dialog.value?.showModal())

const SHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp']
/** The longest side of a screenshot that's sent: still sharp text, a fraction of a phone's file. */
const SHOT_SIDE = 1600

function onShot(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  problem.value = ''
  if (file && !SHOT_TYPES.includes(file.type)) {
    problem.value = t('feedback.shotType')
    input.value = ''
    shot.value = null
    return
  }
  shot.value = file
}

/** A large screenshot is made smaller in the browser before it's sent. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, SHOT_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= 1_500_000) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.85))
}

const reportText = computed(() => [
  `${t('feedback.typeLabel')}: ${t(`feedback.types.${type.value}`)}`,
  '',
  message.value.trim(),
  '',
  contact.value.trim() ? `${t('feedback.contactShort')}: ${contact.value.trim()}` : '',
  ...Object.entries(context).map(([k, v]) => `${k}: ${v}`),
].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n'))

// mailto can't carry a file and long addresses get cut, so the email holds the text only, kept short.
const mailHref = computed(() => `mailto:${owner.email}?subject=${encodeURIComponent(t('feedback.mailSubject'))}&body=${encodeURIComponent(reportText.value.slice(0, 1500))}`)

async function send() {
  if (state.value === 'sending') return
  if (!message.value.trim()) {
    problem.value = t('feedback.needMessage')
    document.getElementById(messageId)?.focus()
    return
  }
  state.value = 'sending'
  problem.value = ''
  try {
    const body = new FormData()
    body.set('type', type.value)
    body.set('message', message.value.trim())
    body.set('contact', contact.value.trim())
    body.set('context', JSON.stringify(context))
    body.set('website', website.value)
    if (shot.value) {
      const blob = await shrink(shot.value).catch(() => null)
      if (!blob) {
        state.value = 'editing'
        problem.value = t('feedback.shotUnreadable')
        return
      }
      if (blob.size > FEEDBACK_LIMITS.screenshot) {
        state.value = 'editing'
        problem.value = t('feedback.shotLarge')
        return
      }
      body.set('screenshot', blob, blob === shot.value ? shot.value.name : 'screenshot.jpg')
    }
    const res = await fetch('/api/feedback', { method: 'POST', body })
    if (!res.ok) throw new Error(String(res.status))
    const { id } = await res.json() as { id: string }
    reference.value = id.slice(0, 8)
    state.value = 'sent'
  }
  catch {
    state.value = 'failed'
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(reportText.value)
    copied.value = true
  }
  catch {
    copied.value = false
  }
}

const close = () => dialog.value?.close()
</script>

<template>
  <dialog ref="dialog" class="report" :aria-labelledby="titleId" @close="open = null">
    <h2 :id="titleId" class="report__title">{{ t('feedback.heading') }}</h2>

    <template v-if="state === 'sent'">
      <p role="status">{{ t('feedback.sent', { ref: reference }) }}</p>
      <p class="report__actions">
        <button type="button" class="btn btn--primary" autofocus @click="close">{{ t('feedback.close') }}</button>
      </p>
    </template>

    <form v-else novalidate @submit.prevent="send">
      <p class="report__note">{{ t('feedback.intro') }}</p>
      <fieldset class="report__types">
        <legend>{{ t('feedback.typeLabel') }}</legend>
        <label v-for="k in FEEDBACK_TYPES" :key="k" class="report__type">
          <input v-model="type" type="radio" name="type" :value="k">
          {{ t(`feedback.types.${k}`) }}
        </label>
      </fieldset>

      <p class="report__field">
        <label :for="messageId">{{ t(`feedback.messageLabel.${type}`) }}</label>
        <textarea
          :id="messageId"
          v-model="message"
          rows="5"
          required
          :maxlength="FEEDBACK_LIMITS.message"
          :aria-invalid="problem === t('feedback.needMessage') || undefined"
          :aria-describedby="problem ? 'report-problem' : undefined"
        />
      </p>

      <p class="report__field">
        <label :for="contactId">{{ t('feedback.contactLabel') }}</label>
        <input :id="contactId" v-model="contact" type="text" autocomplete="email" :maxlength="FEEDBACK_LIMITS.contact">
      </p>

      <p class="report__field">
        <label :for="shotId">{{ t('feedback.shotLabel') }}</label>
        <span :id="shotHintId" class="report__note">{{ t('feedback.shotHint') }}</span>
        <input :id="shotId" type="file" :accept="SHOT_TYPES.join(',')" :aria-describedby="shotHintId" @change="onShot">
      </p>

      <!-- Hidden from people and screen readers: only a bot fills it in (the server then keeps nothing). -->
      <div class="report__trap" aria-hidden="true">
        <label>{{ t('feedback.trap') }} <input v-model="website" type="text" name="website" tabindex="-1" autocomplete="off"></label>
      </div>

      <details class="report__details">
        <summary>{{ t('feedback.detailsSummary') }}</summary>
        <p class="report__note">{{ t('feedback.detailsIntro') }}</p>
        <dl>
          <div v-for="(value, key) in context" :key="key">
            <dt>{{ key }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
      </details>

      <p v-if="problem" id="report-problem" class="report__problem" role="alert">{{ problem }}</p>

      <div v-if="state === 'failed'" class="report__failed" role="alert">
        <p>{{ t('feedback.failed') }}</p>
        <p class="report__actions">
          <button type="button" class="btn" @click="copy">{{ copied ? t('feedback.copied') : t('feedback.copy') }}</button>
          <a class="btn" :href="mailHref">{{ t('feedback.email') }}</a>
        </p>
        <p class="report__note">{{ t('feedback.emailNote', { email: owner.email }) }}</p>
      </div>

      <p class="report__actions">
        <button type="submit" class="btn btn--primary" :disabled="state === 'sending'">
          {{ state === 'sending' ? t('feedback.sending') : state === 'failed' ? t('feedback.tryAgain') : t('feedback.send') }}
        </button>
        <button type="button" class="btn" @click="close">{{ t('feedback.cancel') }}</button>
      </p>
      <p class="report__note">
        {{ t('feedback.privacy') }}
        <NuxtLinkLocale to="/privacy#problem-reports" @click="close">{{ t('feedback.privacyLink') }}</NuxtLinkLocale>
      </p>
    </form>
  </dialog>
</template>

<style scoped lang="scss">
.report {
  @include surface;
  width: min(34rem, calc(100vw - 2 * #{$space-3}));
  max-height: calc(100dvh - 2 * #{$space-3});
  padding: $space-4;
  color: var(--text);

  &::backdrop {
    background: rgb(0 0 0 / 50%);
  }

  form > *,
  > p {
    margin: 0 0 $space-3;
  }

  &__title {
    margin: 0 0 $space-3;
    font-size: $text-lg;
  }

  &__types {
    display: grid;
    gap: $space-1;
    border: 0;
    padding: 0;

    legend {
      margin-bottom: $space-2;
      font-weight: 700;
    }
  }

  &__type {
    display: flex;
    gap: $space-2;
    align-items: center;
    min-height: 44px;
  }

  &__field {
    display: grid;
    gap: $space-1;

    label {
      font-weight: 700;
    }

    textarea,
    input[type='text'] {
      width: 100%;
      padding: $space-2;
      border: 2px solid var(--ink);
      border-radius: $radius-control;
      background: var(--surface);
      color: var(--text);
      font: inherit;
    }

    textarea:focus-visible,
    input:focus-visible {
      @include focus-ring;
    }
  }

  &__trap {
    position: absolute;
    left: -10000px;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }

  &__details {
    summary {
      min-height: 44px;
      display: flex;
      align-items: center;
      cursor: pointer;
    }

    dl {
      display: grid;
      gap: $space-1;
      margin: 0;
      font-size: $text-sm;
    }

    dl > div {
      display: grid;
      grid-template-columns: minmax(7rem, auto) 1fr;
      gap: $space-2;
    }

    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  }

  &__note {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__problem,
  &__failed > p:first-child {
    font-weight: 700;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }
}
</style>
