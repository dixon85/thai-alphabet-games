<script setup lang="ts">
import { unitCrumb } from '~/utils/unitCrumb'
import { isGradedUnit, unitById } from '#content/curriculum'

definePageMeta({
  breadcrumbs: [
    { labelKey: 'nav.lessons', to: '/lessons' },
    { label: unitCrumb, to: route => `/lessons/${String(route.params.set)}` },
    { labelKey: 'results.crumb' },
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
usePageSeo({ titleKey: 'results.title', descriptionKey: 'results.description', noindex: true, params })
</script>

<template>
  <SetResults :unit="unit" />
</template>
