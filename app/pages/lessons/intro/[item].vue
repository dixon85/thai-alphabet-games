<script setup lang="ts">
import { lessonById, unitById } from '#content/curriculum'
import IntroLesson from '~/components/lesson/IntroLesson.vue'

// The introduction (How Thai writing works) has a page of its own (Stage 6.4). Its screens are the whole lesson,
// so their code must arrive with the page: loaded later, they became the page's largest paint (LCP 5 s on a slow
// phone). In the shared lesson page they would add their code to every other lesson (over the 180 KB budget).
// Rendered in the browser only and kept out of search results, as every lesson is.
definePageMeta({
  validate: route => lessonById.has(`intro/${route.params.item}`),
})

const route = useRoute()
const lesson = computed(() => lessonById.get(`intro/${route.params.item}`)!)
const { unitName, lessonName } = usePathNames()
const unit = unitById.get(lesson.value.unitId)!
const params = computed(() => ({ unit: unitName(unit), lesson: lessonName(lesson.value) }))
usePageSeo({ titleKey: 'lesson.title', descriptionKey: 'lesson.description', noindex: true, params })
const { t } = useI18n()
</script>

<template>
  <div class="lesson-page">
    <h1 class="visually-hidden">{{ t('lesson.title', params) }}</h1>
    <LessonRunner :key="lesson.id" :lesson="lesson">
      <template #intro="{ done }">
        <IntroLesson @done="done" />
      </template>
    </LessonRunner>
  </div>
</template>
