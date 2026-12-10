<script setup lang="ts">
// Settings → App (Stages 5.4 and 5.4.1): whether the app is installed, and if not, how to install it here:
// the button where the page can start it (InstallButton), or a line saying where in this browser's own menus.
// Hidden where there's nothing to say: a browser that can't install it, or one that can't tell (private windows).
const { t } = useI18n()
const { kind, installed } = useInstall()
const mounted = ref(false)
onMounted(() => (mounted.value = true))

const message = computed(() => {
  if (installed.value === 'app') return t('install.installedApp')
  if (installed.value === 'browser') return t('install.installedBrowser')
  if (kind.value === 'prompt' || kind.value === 'safari') return t('install.settingsBody')
  if (kind.value) return `${t('install.settingsBody')} ${t(`install.manual.${kind.value}`)}`
  return ''
})
</script>

<template>
  <fieldset v-if="mounted && message">
    <legend>{{ t('install.settingsHeading') }}</legend>
    <p>{{ message }}</p>
    <p v-if="kind === 'prompt' || kind === 'safari'"><InstallButton /></p>
  </fieldset>
</template>
