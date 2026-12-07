<script setup lang="ts">
import { detectPlatform, type Platform } from '~/utils/platform'

// Web pages can't install voices or open system settings, so this page gives the steps for each OS,
// with the visitor's own OS opened first.
definePageMeta({ breadcrumbs: [{ labelKey: 'voiceHelp.crumb' }] })
usePageSeo({ titleKey: 'voiceHelp.title', descriptionKey: 'voiceHelp.description' })

const { t, tm, rt } = useI18n()
const platforms: readonly Platform[] = ['android', 'ios', 'windows', 'mac', 'other']
const detected = ref<Platform | null>(null)

onMounted(() => {
  detected.value = detectPlatform(navigator.userAgent, navigator.maxTouchPoints)
})

const steps = (p: Platform) => (tm(`voiceHelp.platforms.${p}.steps`) as unknown[]).map(s => rt(s as Parameters<typeof rt>[0]))
</script>

<template>
  <article class="page voice-help">
    <h1>{{ t('voiceHelp.heading') }}</h1>
    <p class="lede">{{ t('voiceHelp.lede') }}</p>
    <p class="notice">{{ t('voiceHelp.why') }}</p>

    <details v-for="p in platforms" :key="p" class="platform" :open="detected === p">
      <summary>
        {{ t(`voiceHelp.platforms.${p}.name`) }}
        <span v-if="detected === p" class="platform__yours">{{ t('voiceHelp.yourDevice') }}</span>
      </summary>
      <ol>
        <li v-for="(step, i) in steps(p)" :key="i">{{ step }}</li>
      </ol>
      <p class="platform__note">{{ t(`voiceHelp.platforms.${p}.note`) }}</p>
    </details>

    <p>{{ t('voiceHelp.after') }}</p>
  </article>
</template>

<style scoped lang="scss">
.platform {
  @include surface;
  margin-bottom: $space-3;
  padding: $space-3 $space-4;

  summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2;
    min-height: 44px;
    font-weight: 700;
    cursor: pointer;
  }

  &__yours {
    padding: 0 $space-2;
    border: 2px solid var(--accent);
    border-radius: $radius-pill;
    color: var(--accent);
    font-size: $text-sm;
  }

  ol {
    display: grid;
    gap: $space-2;
    margin: $space-2 0;
  }

  &__note {
    margin: 0;
    color: var(--muted);
    font-size: $text-sm;
  }
}
</style>
