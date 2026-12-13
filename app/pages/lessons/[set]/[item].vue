<script setup lang="ts">
import { lessonById, unitById } from '#content/curriculum'

// One lesson. Rendered in the browser only (it depends on saved progress) and kept out of search results.
definePageMeta({
  // The introduction has its own page (pages/lessons/intro/[item].vue).
  validate: route => route.params.set !== 'intro' && lessonById.has(`${route.params.set}/${route.params.item}`),
})

const route = useRoute()
const lesson = computed(() => lessonById.get(`${route.params.set}/${route.params.item}`)!)
const { unitName, lessonName } = usePathNames()
const unit = unitById.get(lesson.value.unitId)!
const params = computed(() => ({ unit: unitName(unit), lesson: lessonName(lesson.value) }))
usePageSeo({ titleKey: 'lesson.title', descriptionKey: 'lesson.description', noindex: true, params })
const { t } = useI18n()
</script>

<template>
  <div class="lesson-page">
    <h1 class="visually-hidden">{{ t('lesson.title', params) }}</h1>
    <KeyboardBasicsGate v-if="lesson.kind === 'keyboard'">
      <LessonRunner :key="lesson.id" :lesson="lesson" />
    </KeyboardBasicsGate>
    <LessonRunner v-else :key="lesson.id" :lesson="lesson" />
  </div>
</template>
