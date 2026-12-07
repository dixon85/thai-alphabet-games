<script setup lang="ts">
import { unitCrumb } from '~/utils/unitCrumb'
import { isGradedUnit, unitById } from '#content/curriculum'

definePageMeta({
  breadcrumbs: [
    { labelKey: 'nav.lessons', to: '/lessons' },
    { label: unitCrumb, to: route => `/lessons/${String(route.params.set)}` },
    { labelKey: 'practice.crumb' },
  ],
  validate: (route) => {
    const unit = unitById.get(String(route.params.set))
    return !!unit && isGradedUnit(unit)
  },
})

const route = useRoute()
const unit = computed(() => unitById.get(String(route.params.set))!)
const { unitName } = usePathNames()
const params = computed(() => ({ unit: unitName(unit.value) }))
usePageSeo({ titleKey: 'practice.title', descriptionKey: 'practice.description', noindex: true, params })
const { t } = useI18n()
</script>

<template>
  <div>
    <h1 class="visually-hidden">{{ t('practice.title', params) }}</h1>
    <PracticeRunner :key="unit.id" :unit="unit" />
  </div>
</template>
