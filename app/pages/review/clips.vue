<script setup lang="ts">
import { recordedClips } from '#content/recordedClips'
import { recordedItems } from '#content/recordedItems'
import { allClips, type ClipKind } from '#content/clips'
import type { ReviewClip } from '~/composables/useClipReview'
import { clipKey, reviewNotes } from '~/utils/clipReview'

// Check every clip (Stage 5.2; its own page since 5.3.3): every clip made in the chosen voice, for the Thai
// friend to mark OK or wrong. Choosing the voice is /review/voices, sent first. Trial site and previews only
// (nuxt.config.ts reviewRoutes); not linked from anywhere.
definePageMeta({ breadcrumbs: [{ labelKey: 'clipReview.crumb' }] })
usePageSeo({ titleKey: 'clipReview.title', descriptionKey: 'clipReview.description', noindex: true })

const { t } = useI18n()
const { state } = useClipReview()

// Every clip that has been made, grouped as the app uses them.
const KINDS: readonly ClipKind[] = ['letter', 'sound', 'vowel', 'key', 'word', 'syllable', 'chant']
const made = allClips().filter(c => recordedItems.has(c.id))
const groups = KINDS
  .map(kind => ({
    kind,
    clips: made.filter(c => c.kind === kind).map((c): ReviewClip => ({ id: c.id, written: c.written, name: c.name, text: c.text, src: `/audio/${c.id}.mp3`, hash: recordedClips.clips[c.id] })),
  }))
  .filter(g => g.clips.length)
const clips = groups.flatMap(g => g.clips)
// Only clips not yet approved, unless Show everything is on (Stage 6.5.4).
const { showAll, approved, keep } = useReviewFilter(clips)
const shownGroups = computed(() => groups.map(g => ({ ...g, clips: g.clips.filter(keep) })).filter(g => g.clips.length))
const shown = computed(() => shownGroups.value.flatMap(g => g.clips))
const voice = recordedClips.voice?.split('-').at(-1) ?? null

const notes = computed(() => reviewNotes([], shown.value, state.value, {
  ...reviewLabels(t, t('clipReview.notes.title', { date: today() })),
  clips: voice ? t('clipReview.notes.clips', { voice }) : t('clipReview.notes.clipsNoVoice'),
}, state.value.comments.clips))
</script>

<template>
  <article class="page clip-review">
    <header>
      <h1>{{ t('clipReview.heading') }}</h1>
      <p class="lede">{{ t('clipReview.lede') }}</p>
    </header>

    <template v-if="groups.length">
      <ol class="clip-review__steps">
        <li>{{ t('clipReview.steps.listen') }}</li>
        <li>{{ t('clipReview.steps.mark') }}</li>
        <li>{{ t('clipReview.steps.send') }}</li>
      </ol>
      <p class="notice">{{ t('clipReview.saved') }}</p>

      <section class="clip-review__part" aria-labelledby="clips-title">
        <h2 id="clips-title">{{ t('clipReview.clips.heading') }}</h2>
        <p>{{ t('clipReview.clips.intro', { count: clips.length, voice }) }}</p>
        <ReviewShown v-model="showAll" :approved="approved" :shown="shown.length" />
        <ClipReviewList v-for="group in shownGroups" :key="group.kind" :list-id="group.kind" :title="t(`clipReview.clips.${group.kind}`)" :clips="group.clips" />
      </section>

      <ReviewSend v-if="shown.length" page="clips" :notes="notes" :keys="shown.map(clipKey)" :step="2" />
    </template>
    <p v-else class="notice">{{ t('clipReview.clips.none') }}</p>
  </article>
</template>

<style scoped lang="scss">
@use '~/assets/scss/review' as *;
</style>
