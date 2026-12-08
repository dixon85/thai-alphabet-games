<script setup lang="ts">
import { recordableItems, recordedClips, recordedItems, spokenItemInfo, type SpokenItemInfo } from '#content/audio'
import type { AuditionManifest } from '#shared/types/voices'
import type { ReviewClip } from '~/composables/useClipReview'
import { reviewNotes } from '~/utils/clipReview'

// The voice-clip check (Stage 5.2), for the Thai friend who checks the AI clips. Only on the trial site and
// previews: a build for a real domain leaves this page and public/voice-review out (nuxt.config.ts,
// modules/static-host). Not linked from anywhere; Ben sends the address.
definePageMeta({ breadcrumbs: [{ labelKey: 'clipReview.crumb' }] })
usePageSeo({ titleKey: 'clipReview.title', descriptionKey: 'clipReview.description', noindex: true })

const { t } = useI18n()
const { state, clear } = useClipReview()

const toClip = (info: SpokenItemInfo, extra: Partial<ReviewClip> & { src: string }): ReviewClip =>
  ({ id: info.id, written: info.written, name: info.name, text: info.text, ...extra })

// Every generated clip, grouped as the app teaches them.
const recorded = recordableItems()
  .filter(id => recordedItems.has(id))
  .map(spokenItemInfo)
  .filter(info => info !== undefined)
const groups = (['letter', 'sound', 'vowel', 'key'] as const)
  .map(kind => ({
    kind,
    clips: recorded.filter(i => i.kind === kind).map(i => toClip(i, { src: `/audio/${i.id}.mp3`, hash: recordedClips.clips[i.id] })),
  }))
  .filter(g => g.clips.length)
const allClips = groups.flatMap(g => g.clips)
const voice = recordedClips.voice?.split('-').at(-1) ?? null

// The audition, if one has been generated (pnpm voices audition): each voice reading the same tricky names.
// Read at build time, so a site without one makes no request for it.
const auditionFile = import.meta.glob<AuditionManifest>('../../../public/voice-review/audition.json', { eager: true, import: 'default' })
const audition = Object.values(auditionFile)[0] ?? null
const auditionGroups = (audition?.voices ?? []).map(v => ({
  voice: v,
  clips: (audition?.items ?? []).flatMap((item) => {
    const info = spokenItemInfo(item.id)
    // The text is the one the voice read, which may be older than the app's current text.
    return info ? [toClip({ ...info, text: item.text }, { src: `/voice-review/${v}/${item.id}.mp3`, voice: v })] : []
  }),
}))

const notes = computed(() => reviewNotes(auditionGroups.flatMap(g => g.clips), allClips, state.value, {
  title: t('clipReview.notes.title', { date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }),
  audition: t('clipReview.notes.audition'),
  favourite: t('clipReview.notes.favourite'),
  clips: voice ? t('clipReview.notes.clips', { voice }) : t('clipReview.notes.clipsNoVoice'),
  checked: counts => t('clipReview.notes.checked', counts),
  wrong: t('clipReview.notes.wrong'),
  noNote: t('clipReview.notes.noNote'),
  comment: t('clipReview.notes.comment'),
}))

const copyStatus = ref<'idle' | 'copied' | 'failed'>('idle')
const notesBox = useTemplateRef<HTMLTextAreaElement>('notesBox')
async function copyNotes() {
  try {
    await navigator.clipboard.writeText(notes.value)
    copyStatus.value = 'copied'
  }
  catch {
    // Clipboard blocked: select the text so a long-press or Ctrl+C copies it.
    notesBox.value?.select()
    copyStatus.value = 'failed'
  }
}
watch(notes, () => (copyStatus.value = 'idle'))

// Clearing every mark takes two presses, without a browser dialog.
const confirmingClear = ref(false)
function onClear() {
  if (!confirmingClear.value) {
    confirmingClear.value = true
    return
  }
  clear()
  confirmingClear.value = false
}
</script>

<template>
  <article class="page clip-review">
    <header>
      <h1>{{ t('clipReview.heading') }}</h1>
      <p class="lede">{{ t('clipReview.lede') }}</p>
    </header>
    <ol class="clip-review__steps">
      <li>{{ t('clipReview.steps.listen') }}</li>
      <li>{{ t('clipReview.steps.mark') }}</li>
      <li>{{ t('clipReview.steps.send') }}</li>
    </ol>
    <p class="notice">{{ t('clipReview.saved') }}</p>

    <p v-if="!auditionGroups.length && !groups.length" class="notice">{{ t('clipReview.nothing') }}</p>

    <section v-if="auditionGroups.length" class="clip-review__part" aria-labelledby="audition-title">
      <h2 id="audition-title">{{ t('clipReview.audition.heading') }}</h2>
      <p>{{ t('clipReview.audition.intro', { count: auditionGroups.length }) }}</p>
      <details v-for="(group, i) in auditionGroups" :key="group.voice" class="clip-review__voice" :open="i === 0">
        <summary>
          {{ t('clipReview.audition.voice', { voice: group.voice }) }}
          <span v-if="state.favourite === group.voice" class="clip-review__badge">{{ t('clipReview.audition.favouriteBadge') }}</span>
        </summary>
        <ClipReviewList :list-id="`audition-${group.voice}`" title-hidden :title="t('clipReview.audition.voice', { voice: group.voice })" :clips="group.clips">
          <template #extra>
            <label class="clip-review__favourite">
              <input v-model="state.favourite" type="radio" name="favourite" :value="group.voice">
              {{ t('clipReview.audition.favourite') }}
            </label>
          </template>
        </ClipReviewList>
      </details>
    </section>

    <section class="clip-review__part" aria-labelledby="clips-title">
      <h2 id="clips-title">{{ t('clipReview.clips.heading') }}</h2>
      <template v-if="groups.length">
        <p>{{ t('clipReview.clips.intro', { count: allClips.length, voice }) }}</p>
        <ClipReviewList v-for="group in groups" :key="group.kind" :list-id="group.kind" :title="t(`clipReview.clips.${group.kind}`)" :clips="group.clips" />
      </template>
      <p v-else-if="auditionGroups.length">{{ t('clipReview.clips.afterAudition') }}</p>
      <p v-else>{{ t('clipReview.clips.none') }}</p>
    </section>

    <section class="clip-review__part" aria-labelledby="send-title">
      <h2 id="send-title">{{ t('clipReview.send.heading') }}</h2>
      <label class="clip-review__field">
        {{ t('clipReview.send.comment') }}
        <textarea v-model="state.comment" class="text-input" rows="3" />
      </label>
      <label class="clip-review__field">
        {{ t('clipReview.send.preview') }}
        <textarea ref="notesBox" class="text-input clip-review__notes" :value="notes" rows="8" readonly />
      </label>
      <div class="clip-review__actions">
        <button type="button" class="btn btn--primary" @click="copyNotes">{{ t('clipReview.send.copy') }}</button>
        <button type="button" class="btn" :aria-describedby="confirmingClear ? 'clear-warning' : undefined" @click="onClear">
          {{ confirmingClear ? t('clipReview.send.clearConfirm') : t('clipReview.send.clear') }}
        </button>
      </div>
      <p role="status" class="clip-review__status">
        <template v-if="copyStatus === 'copied'">{{ t('clipReview.send.copied') }}</template>
        <template v-else-if="copyStatus === 'failed'">{{ t('clipReview.send.copyFailed') }}</template>
      </p>
      <p v-if="confirmingClear" id="clear-warning" class="clip-review__warning">{{ t('clipReview.send.clearWarning') }}</p>
    </section>
  </article>
</template>

<style scoped lang="scss">
.clip-review {
  &__steps {
    margin: 0;
    padding-left: $space-5;
  }

  &__part {
    display: grid;
    gap: $space-4;

    > h2,
    > p {
      margin: 0;
    }
  }

  &__voice {
    @include surface;
    padding: $space-2 $space-4;

    summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: $space-2;
      min-height: 44px;
      font-weight: 700;
      cursor: pointer;
    }

    &[open] summary {
      margin-bottom: $space-3;
    }
  }

  &__badge {
    padding: 0 $space-2;
    border: 2px solid var(--accent);
    border-radius: $radius-pill;
    font-size: $text-sm;
  }

  &__favourite {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    font-weight: 700;
    cursor: pointer;

    input {
      width: 1.25rem;
      height: 1.25rem;
    }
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

  &__status,
  &__warning {
    margin: 0;
  }

  &__warning {
    color: var(--bad);
    font-weight: 700;
  }
}
</style>
