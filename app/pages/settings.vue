<script setup lang="ts">
import type { MotionSetting, ThemeSetting } from '~/stores/settings'
import { owner } from '#content/owner'
import { KEYBOARD_LAYOUTS, type KeyboardLayout } from '~/utils/keyLayouts'

definePageMeta({ breadcrumbs: [{ labelKey: 'nav.settings' }] })
usePageSeo({ titleKey: 'settings.title', descriptionKey: 'settings.description', noindex: true })

const { t } = useI18n()
const localePath = useLocalePath()
const store = useSettingsStore()
const stats = useStats()
const progress = useProgressStore()
const { thaiVoices, voicesLoaded } = useAudio()

const s = computed(() => store.settings)

const motionOptions = computed<{ value: MotionSetting, label: string }[]>(() => [
  { value: 'system', label: t('settings.motionSystem') },
  { value: 'reduce', label: t('settings.motionReduce') },
  { value: 'full', label: t('settings.motionFull') },
])

const themeOptions = computed<{ value: ThemeSetting, label: string }[]>(() => [
  { value: 'system', label: t('settings.themeSystem') },
  { value: 'light', label: t('settings.themeLight') },
  { value: 'dark', label: t('settings.themeDark') },
])

const layoutOptions = computed(() => KEYBOARD_LAYOUTS.map(value => ({ value, label: t(`settings.keyboardLayouts.${value}`) })))
const { source: keyNamesFrom } = useKeyLabels()
const shortcutsHelp = useShortcutsHelp()

// One-time tips (the first cards' tours, the swipe hint, the phone keyboard tip) come back.
const tipsReset = ref(false)
function showTipsAgain() {
  store.update({ seenTips: [] })
  tipsReset.value = true
}

const resetWord = computed(() => t('settings.resetWord'))
const resetInput = ref('')
const resetDone = ref(false)
// Starting again from nothing brings back the one-time tips (card tours, swipe hint, phone keyboard tip), as
// for a new learner (Stage 6.4); the real settings (theme, voice, speed, shortcuts) are kept.
function resetProgress() {
  if (resetInput.value.trim().toLowerCase() !== resetWord.value.toLowerCase()) return
  progress.reset()
  store.update({ seenTips: [] })
  resetInput.value = ''
  resetDone.value = true
}
</script>

<template>
  <div class="page settings">
    <h1>{{ t('settings.heading') }}</h1>
    <p class="lede">{{ t('settings.lede') }}</p>

    <form class="settings__form" @submit.prevent>
      <fieldset>
        <legend>{{ t('settings.display') }}</legend>
        <label class="check">
          <input id="romanisation" type="checkbox" :checked="s.showRomanisation" @change="store.update({ showRomanisation: ($event.target as HTMLInputElement).checked })">
          {{ t('settings.romanisation') }}
        </label>
        <p class="hint">{{ t('settings.romanisationHint') }}</p>

        <p id="theme-label" class="field-label">{{ t('settings.theme') }}</p>
        <div class="radios" role="radiogroup" aria-labelledby="theme-label">
          <label v-for="o in themeOptions" :key="o.value" class="check">
            <input :id="`theme-${o.value}`" type="radio" name="theme" :value="o.value" :checked="s.theme === o.value" @change="store.update({ theme: o.value })">
            {{ o.label }}
          </label>
        </div>

        <p id="motion-label" class="field-label">{{ t('settings.motion') }}</p>
        <div class="radios" role="radiogroup" aria-labelledby="motion-label">
          <label v-for="o in motionOptions" :key="o.value" class="check">
            <input :id="`motion-${o.value}`" type="radio" name="motion" :value="o.value" :checked="s.motion === o.value" @change="store.update({ motion: o.value })">
            {{ o.label }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>{{ t('settings.games') }}</legend>
        <label class="check">
          <input id="listening" type="checkbox" :checked="s.listeningQuiz" @change="store.update({ listeningQuiz: ($event.target as HTMLInputElement).checked })">
          {{ t('settings.listeningQuiz') }}
        </label>
        <p class="hint">{{ t('settings.listeningQuizHint') }}</p>

        <label for="keyboard-layout" class="field-label">{{ t('settings.keyboardLayout') }}</label>
        <select id="keyboard-layout" class="select" :value="s.keyboardLayout" aria-describedby="keyboard-layout-hint" @change="store.update({ keyboardLayout: ($event.target as HTMLSelectElement).value as KeyboardLayout })">
          <option v-for="o in layoutOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <p id="keyboard-layout-hint" class="hint">
          {{ t('settings.keyboardLayoutHint') }}
          <template v-if="s.keyboardLayout === 'auto'">{{ keyNamesFrom === 'browser' ? t('settings.keyboardLayoutFound') : t('settings.keyboardLayoutNotFound') }}</template>
        </p>

        <label id="keyboard-shortcuts" class="check">
          <input type="checkbox" :checked="s.keyboardShortcuts" aria-describedby="keyboard-shortcuts-hint" @change="store.update({ keyboardShortcuts: ($event.target as HTMLInputElement).checked })">
          {{ t('settings.shortcuts') }}
        </label>
        <p id="keyboard-shortcuts-hint" class="hint">{{ t('settings.shortcutsHint') }}</p>
        <p><button type="button" class="btn btn--small" @click="shortcutsHelp = true">{{ t('settings.shortcutsList') }}</button></p>

        <p id="tips-again" class="settings__tips">
          <button type="button" class="btn btn--small" aria-describedby="tips-again-hint" @click="showTipsAgain">{{ t('settings.tipsAgain') }}</button>
          <span role="status">{{ tipsReset ? t('settings.tipsAgainDone') : '' }}</span>
        </p>
        <p id="tips-again-hint" class="hint">{{ t('settings.tipsAgainHint') }}</p>
      </fieldset>

      <fieldset>
        <legend>{{ t('settings.sound') }}</legend>
        <ClientOnly>
          <template v-if="voicesLoaded && thaiVoices.length === 0">
            <p>{{ t('audio.noVoiceHelp') }} <NuxtLink :to="localePath('/help/thai-voice')">{{ t('audio.howToAdd') }}</NuxtLink></p>
          </template>
          <template v-else>
            <label for="voice" class="field-label">{{ t('settings.voice') }}</label>
            <select id="voice" class="select" :value="s.voiceName ?? ''" @change="store.update({ voiceName: ($event.target as HTMLSelectElement).value || null })">
              <option value="">{{ t('settings.voiceDefault') }}</option>
              <option v-for="v in thaiVoices" :key="v.name" :value="v.name">{{ v.name }}</option>
            </select>
          </template>
        </ClientOnly>
        <label for="rate" class="field-label">{{ t('settings.speed', { rate: s.speechRate.toFixed(1) }) }}</label>
        <input id="rate" type="range" min="0.5" max="1.2" step="0.1" :value="s.speechRate" class="range" @input="store.update({ speechRate: Number(($event.target as HTMLInputElement).value) })">
        <p class="hint">{{ t('settings.soundHint') }}</p>

        <label class="check">
          <input id="keep-awake" type="checkbox" :checked="s.keepSpeakersAwake" aria-describedby="keep-awake-hint" @change="store.update({ keepSpeakersAwake: ($event.target as HTMLInputElement).checked })">
          {{ t('settings.keepAwake') }}
        </label>
        <p id="keep-awake-hint" class="hint">{{ t('settings.keepAwakeHint') }}</p>
      </fieldset>

      <ProgressFileSettings />

      <InstallSettings />

      <fieldset v-if="stats.available.value">
        <legend>{{ t('settings.stats') }}</legend>
        <label class="check">
          <input id="usage-stats" type="checkbox" :checked="s.usageStats" aria-describedby="usage-stats-hint" @change="store.update({ usageStats: ($event.target as HTMLInputElement).checked })">
          {{ t('settings.statsLabel') }}
        </label>
        <p id="usage-stats-hint" class="hint">
          {{ t('settings.statsHint') }}
          <NuxtLink :to="`${localePath('/privacy')}#usage-statistics`">{{ t('settings.statsMore') }}</NuxtLink>
        </p>
      </fieldset>

      <fieldset v-if="owner.koFi">
        <legend>{{ t('support.heading') }}</legend>
        <p>{{ t('support.body') }}</p>
        <p><SupportLink variant="button" /></p>
      </fieldset>

      <fieldset>
        <legend>{{ t('settings.progress') }}</legend>
        <p>{{ t('settings.resetHelp', { word: resetWord }) }}</p>
        <label for="reset" class="field-label">{{ t('settings.resetLabel', { word: resetWord }) }}</label>
        <div class="reset">
          <input id="reset" v-model="resetInput" type="text" class="text-input" autocomplete="off">
          <button type="button" class="btn" :disabled="resetInput.trim().toLowerCase() !== resetWord.toLowerCase()" @click="resetProgress">
            {{ t('settings.reset') }}
          </button>
        </div>
        <p role="status">{{ resetDone ? t('settings.resetDone') : '' }}</p>
      </fieldset>
    </form>
    <p class="hint">{{ t('settings.savedHint') }}</p>
  </div>
</template>

<style scoped lang="scss">
.settings__tips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2 $space-3;
  margin: 0;
}

.settings__form {
  display: grid;
  gap: $space-5;
}

:deep(fieldset) {
  @include surface;
  display: grid;
  gap: $space-2;
  margin: 0;
  padding: $space-4 $space-5 $space-5;
}

:deep(legend) {
  padding: 0 $space-2;
  font-family: $font-display;
  font-size: $text-lg;
  font-weight: 700;
}

:deep(.check) {
  display: flex;
  align-items: center;
  gap: $space-3;
  min-height: 44px;
  font-weight: 600;

  input {
    width: 1.25rem;
    height: 1.25rem;
    accent-color: var(--accent);
  }
}

.radios {
  display: flex;
  flex-wrap: wrap;
  gap: 0 $space-5;
}

:deep(.field-label) {
  margin: $space-3 0 0;
  font-weight: 600;
}

:deep(.hint) {
  margin: 0;
  color: var(--muted);
  font-size: $text-sm;
}


.range {
  width: min(100%, 20rem);
  min-height: 44px;
  accent-color: var(--accent);
}

.reset {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
}
</style>
