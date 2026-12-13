<script setup lang="ts">
// Plays an item through useAudio. Voices load asynchronously and only exist in the browser,
// so availability is decided after mount to keep server and client HTML identical.
const props = withDefaults(defineProps<{
  itemId: string
  /** Visible button text. */
  label: string
  /** Text to speak when the item has no spoken form of its own (e.g. an example word). */
  text?: string
  /** Show the "No Thai voice" note. Turn off for secondary buttons so the note appears once per card. */
  showNote?: boolean
  /**
   * A round 🔊 button that fits beside a heading; the label becomes its accessible name. Without a voice it
   * shows greyed out with a small ⓘ link to the help page instead of a line of text.
   */
  icon?: boolean
}>(), { text: undefined, showNote: true, icon: false })

// `played`: the sound has finished (or couldn't play). A lesson's Continue waits for it: Stage 6.4.2 made it the
// end, not the start, so the name is heard before the learner can go on.
const emit = defineEmits<{ played: [source: 'recording' | 'voice' | 'none'] }>()

const { t } = useI18n()
const localePath = useLocalePath()
const { canPlay, voicesLoaded, playToEnd } = useAudio()

const mounted = ref(false)
onMounted(() => (mounted.value = true))

const unavailable = computed(() => mounted.value && voicesLoaded.value && !canPlay(props.itemId))

async function onClick() {
  emit('played', await playToEnd(props.itemId, props.text))
}

defineExpose({ play: onClick })
</script>

<template>
  <span v-if="icon" class="play play--icon">
    <button type="button" class="play__icon" :disabled="unavailable" :aria-label="unavailable ? `${label}: ${t('audio.noVoice')}` : label" @click="onClick">
      <span aria-hidden="true">🔊</span>
    </button>
    <NuxtLink v-if="unavailable && showNote" :to="localePath('/help/thai-voice')" class="play__info" :aria-label="`${t('audio.noVoice')}: ${t('audio.howToAdd')}`" :title="t('audio.howToAdd')">
      <span aria-hidden="true">ⓘ</span>
    </NuxtLink>
  </span>
  <span v-else class="play">
    <button type="button" class="btn play__button" :disabled="unavailable" :aria-describedby="unavailable && showNote ? `${itemId}-novoice` : undefined" @click="onClick">
      <span aria-hidden="true">▶</span>
      {{ label }}
    </button>
    <span v-if="unavailable && showNote" :id="`${itemId}-novoice`" class="play__note">
      {{ t('audio.noVoice') }}.
      <NuxtLink :to="localePath('/help/thai-voice')">{{ t('audio.howToAdd') }}</NuxtLink>
    </span>
  </span>
</template>

<style scoped lang="scss">
.play {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;

  &__icon {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: var(--surface);
    font-size: 1.25rem;
    line-height: 1;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--accent-soft, var(--bg));
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.45;
      filter: grayscale(1);
    }
  }

  &__info {
    display: inline-grid;
    place-items: center;
    min-width: 44px;
    min-height: 44px;
    font-size: 1.25rem;
    text-decoration: none;
  }

  &__note {
    color: var(--muted);
    font-size: $text-sm;
  }
}
</style>
