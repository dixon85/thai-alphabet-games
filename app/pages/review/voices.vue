<script setup lang="ts">
import { spokenItemInfo } from '#content/audio'
import type { AuditionManifest } from '#shared/types/voices'
import type { ReviewClip } from '~/composables/useClipReview'
import { clipKey, reviewNotes } from '~/utils/clipReview'

// Choose a voice (Stage 5.3.3; one page with the clip check until then): every voice in the audition reading
// the same tricky names, for the Thai friend to pick one. The clips themselves are checked on /review/clips,
// sent separately, so this page never mentions a voice already in use. Trial site and previews only
// (nuxt.config.ts reviewRoutes); not linked from anywhere.
definePageMeta({ breadcrumbs: [{ labelKey: 'clipReview.voices.crumb' }] })
usePageSeo({ titleKey: 'clipReview.voices.title', descriptionKey: 'clipReview.voices.description', noindex: true })

const { t } = useI18n()
const { state } = useClipReview()

// The audition (pnpm voices audition), read at build time so a site without one makes no request for it.
const auditionFile = import.meta.glob<AuditionManifest>('../../../public/voice-review/audition.json', { eager: true, import: 'default' })
const audition = Object.values(auditionFile)[0] ?? null
const groups = (audition?.voices ?? []).map(v => ({
  voice: v,
  clips: (audition?.items ?? []).flatMap((item): ReviewClip[] => {
    const info = spokenItemInfo(item.id)
    // The text is the one the voice read, which may be older than the app's current text.
    return info ? [{ id: info.id, written: info.written, name: info.name, text: item.text, src: `/voice-review/${v}/${item.id}.mp3`, voice: v }] : []
  }),
}))
const clips = groups.flatMap(g => g.clips)
// Only clips not yet approved, unless Show everything is on (Stage 6.5.4).
const { showAll, approved, keep } = useReviewFilter(clips)
const shownGroups = computed(() => groups.map(g => ({ ...g, clips: g.clips.filter(keep) })))
const shown = computed(() => shownGroups.value.flatMap(g => g.clips))

const notes = computed(() => reviewNotes(shown.value, [], state.value, reviewLabels(t, t('clipReview.voices.notesTitle', { date: today() })), state.value.comments.voices))
</script>

<template>
  <article class="page clip-review">
    <header>
      <h1>{{ t('clipReview.voices.heading') }}</h1>
      <p class="lede">{{ t('clipReview.voices.lede') }}</p>
    </header>

    <template v-if="groups.length">
      <ol class="clip-review__steps">
        <li>{{ t('clipReview.voices.steps.listen') }}</li>
        <li>{{ t('clipReview.voices.steps.mark') }}</li>
        <li>{{ t('clipReview.voices.steps.choose') }}</li>
        <li>{{ t('clipReview.steps.send') }}</li>
      </ol>
      <p class="notice">{{ t('clipReview.saved') }}</p>

      <section class="clip-review__part" aria-labelledby="audition-title">
        <h2 id="audition-title">{{ t('clipReview.audition.heading') }}</h2>
        <p>{{ t('clipReview.audition.intro', { count: groups.length }) }}</p>
        <ReviewShown v-model="showAll" :approved="approved" :shown="shown.length" />
        <details v-for="(group, i) in shownGroups" :key="group.voice" class="clip-review__voice" :open="i === 0">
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

      <ReviewSend page="voices" :notes="notes" :keys="shown.map(clipKey)" :step="2" />
    </template>
    <p v-else class="notice">{{ t('clipReview.voices.none') }}</p>
  </article>
</template>

<style scoped lang="scss">
@use '~/assets/scss/review' as *;
</style>
