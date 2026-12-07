<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const config = useRuntimeConfig()

interface Crumb {
  label: string
  to?: string
}

// From page meta. Labels are worked out here from the route, never set later by the page, so the server and the
// browser always render the same trail (the layout renders before the page).
const trail = computed<Crumb[]>(() =>
  (route.meta.breadcrumbs ?? []).map(b => ({
    label: b.label ? b.label(route, (key, params) => t(key, params ?? {})) : t(b.labelKey ?? ''),
    to: typeof b.to === 'function' ? b.to(route) : b.to,
  })),
)

// BreadcrumbList structured data for search engines.
useHead(() => {
  if (trail.value.length === 0) return {}
  const items: Crumb[] = [{ label: t('nav.home'), to: '/' }, ...trail.value]
  return {
    script: [
      {
        key: 'breadcrumbs-ld',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          'itemListElement': items.map((item, i) => ({
            '@type': 'ListItem',
            'position': i + 1,
            'name': item.label,
            'item': new URL(item.to ?? route.path, config.public.siteUrl).toString(),
          })),
        }),
      },
    ],
  }
})
</script>

<template>
  <nav v-if="trail.length" :aria-label="t('a11y.breadcrumbs')" class="breadcrumbs container">
    <ol>
      <li>
        <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink>
      </li>
      <li v-for="(item, i) in trail" :key="i">
        <NuxtLink v-if="item.to && i < trail.length - 1" :to="localePath(item.to)">{{ item.label }}</NuxtLink>
        <span v-else aria-current="page">{{ item.label }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped lang="scss">
.breadcrumbs {
  padding-block: $space-3;
  font-size: $text-sm;

  ol {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li:not(:last-child)::after {
    content: '/';
    margin-inline-start: $space-2;
    color: var(--muted);
  }

  span {
    color: var(--muted);
  }
}
</style>
