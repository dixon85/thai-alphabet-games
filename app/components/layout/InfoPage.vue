<script setup lang="ts">
import { owner } from '#content/owner'

// Shared layout for the About, Privacy, Terms and Accessibility pages. Text comes from i18n `<section>.*`:
// `body`, paragraphs; `sections`, headed parts (`id` gives the heading an anchor, e.g. /privacy#usage-statistics),
// each with paragraphs; `updated`, a "last updated" line. The owner's details (content/owner.ts) can appear in
// any of them as {name}, {country}, {region}; `contact` adds the contact block (name, email, address).
const props = defineProps<{
  section: 'about' | 'privacy' | 'terms' | 'accessibility'
  /** Show who runs the site and how to reach them (privacy, terms and about). */
  contact?: boolean
}>()

const { t, te, tm, rt, localeProperties } = useI18n()

const params = { name: owner.name, country: owner.country, region: owner.analyticsRegion }
type Message = Parameters<typeof rt>[0]
// tm, not te: te recognises single messages only, so it reports a list of paragraphs or sections as missing.
const read = (key: string) => {
  const value = tm(key) as unknown
  return Array.isArray(value) ? value : []
}

const paragraphs = computed(() => read(`${props.section}.body`).map(p => rt(p as Message, params)))
const sections = computed(() => read(`${props.section}.sections`).map((raw) => {
  const s = raw as { id?: Message, heading: Message, body: Message[] }
  return { id: s.id ? rt(s.id) : undefined, heading: rt(s.heading, params), body: s.body.map(p => rt(p, params)) }
}))
const draftKey = computed(() => `${props.section}.draft`)
const updatedKey = computed(() => `${props.section}.updated`)
// In the locale's own language tag (en-GB: 11 December 2026), as on the home page.
const updatedDate = computed(() => new Intl.DateTimeFormat(localeProperties.value.language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${owner.legalUpdated}T12:00:00Z`)))
const updated = computed(() => (te(updatedKey.value) ? t(updatedKey.value, { date: updatedDate.value }) : ''))
</script>

<template>
  <article class="page info">
    <h1>{{ t(`${section}.heading`) }}</h1>
    <p v-if="te(draftKey)" class="notice">{{ t(draftKey) }}</p>
    <p v-if="updated" class="info__updated">{{ updated }}</p>
    <p v-for="(text, i) in paragraphs" :key="`p${i}`">{{ text }}</p>
    <section v-for="(s, i) in sections" :key="`s${i}`" :aria-labelledby="s.id ?? `info-${section}-${i}`">
      <h2 :id="s.id ?? `info-${section}-${i}`">{{ s.heading }}</h2>
      <p v-for="(text, j) in s.body" :key="j">{{ text }}</p>
    </section>
    <slot />
    <section v-if="contact" :aria-labelledby="`info-${section}-contact`">
      <h2 :id="`info-${section}-contact`">{{ t('owner.heading') }}</h2>
      <address class="info__contact">
        {{ owner.name }}<br>
        <template v-if="owner.address">{{ owner.address }}<br></template>
        <template v-else>{{ owner.country }}<br></template>
        <a :href="`mailto:${owner.email}`">{{ owner.email }}</a>
      </address>
    </section>
  </article>
</template>

<style scoped lang="scss">
.info {
  &__updated {
    color: var(--muted);
  }

  &__contact {
    font-style: normal;
  }
}
</style>
