<script setup lang="ts">
const { t } = useI18n()
const i18nHead = useLocaleHead()

useHead({
  htmlAttrs: { lang: () => i18nHead.value.htmlAttrs?.lang ?? 'en' },
  titleTemplate: (title?: string) => {
    const site = t('site.name')
    return title && !title.includes(site) ? `${title} | ${site}` : title || site
  },
  link: () => i18nHead.value.link ?? [],
  meta: () => i18nHead.value.meta ?? [],
})
</script>

<template>
  <!-- Tells screen readers when the page changes after client-side navigation (links, arrow keys). -->
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
