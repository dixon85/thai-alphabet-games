<script setup lang="ts">
import { LEVELS, type Level } from '~/utils/difficulty'

// Easy / Medium / Hard / Expert, with one line saying what the chosen level means in this game.
const props = defineProps<{
  gameKey: string
  /** Where the level descriptions live, when they depend on more than the game (e.g. typing or tapping). */
  descPath?: string
}>()
const level = defineModel<Level>({ required: true })
const { t } = useI18n()
const options = computed(() => LEVELS.map(l => ({ value: l, label: t(`difficulty.${l}`) })))
const describedBy = computed(() => `level-desc-${props.gameKey}`)
</script>

<template>
  <div class="level">
    <ChipGroup v-model="level" :label="t('difficulty.label')" :options="options" :aria-describedby="describedBy" />
    <p :id="describedBy" class="level__desc">{{ t(`${descPath ?? `games.${gameKey}.levels`}.${level}`) }}</p>
  </div>
</template>

<style scoped lang="scss">
.level {
  display: grid;
  gap: $space-2;

  &__desc {
    margin: 0;
    color: var(--muted);
    font-size: $text-sm;
  }
}
</style>
