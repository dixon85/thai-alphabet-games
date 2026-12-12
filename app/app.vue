<script setup lang="ts">
import bricolageLatin from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url'
import sarabunLatin400 from '@fontsource/sarabun/files/sarabun-latin-400-normal.woff2?url'
import sarabunLatin600 from '@fontsource/sarabun/files/sarabun-latin-600-normal.woff2?url'
import sarabunLatin700 from '@fontsource/sarabun/files/sarabun-latin-700-normal.woff2?url'
import sarabunThai700 from '@fontsource/sarabun/files/sarabun-thai-700-normal.woff2?url'

const { t } = useI18n()
const i18nHead = useLocaleHead()

// The fonts every page uses, requested with the HTML rather than once the browser has laid out text that needs
// them: arriving late, they swapped in after the first paint and moved the page (layout shift on the home page and
// the learning path, Stage 6.2). Every page downloaded them anyway. The same files as the stylesheets' @font-face,
// so nothing loads twice.
const fontPreloads = [bricolageLatin, sarabunLatin400, sarabunLatin600, sarabunLatin700, sarabunThai700]
  .map(href => ({ rel: 'preload' as const, as: 'font' as const, type: 'font/woff2', href, crossorigin: 'anonymous' as const }))

useHead({
  htmlAttrs: { lang: () => i18nHead.value.htmlAttrs?.lang ?? 'en' },
  titleTemplate: (title?: string) => {
    const site = t('site.name')
    return title && !title.includes(site) ? `${title} | ${site}` : title || site
  },
  link: () => [...fontPreloads, ...(i18nHead.value.link ?? [])],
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
