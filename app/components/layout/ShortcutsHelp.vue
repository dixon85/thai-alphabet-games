<script setup lang="ts">
// The keyboard shortcuts, listed (Stage 6.3). Opened with ?, or from the footer and Settings. The layout loads
// it only when it's opened (LazyShortcutsHelp), so pages don't download it otherwise.
const open = useShortcutsHelp()
const { t } = useI18n()
const localePath = useLocalePath()
const on = useShortcutsOn()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()

onMounted(() => dialog.value?.showModal())

const rows = computed(() => [
  { keys: ['Enter'], what: t('shortcuts.enter') },
  { keys: ['1', '2', '3', '4'], what: t('shortcuts.choice') },
  { keys: ['R'], what: t('shortcuts.play') },
  { keys: ['←', '→'], what: t('shortcuts.arrows') },
  { keys: ['?'], what: t('shortcuts.help') },
])
</script>

<template>
  <dialog ref="dialog" class="keys" :aria-labelledby="titleId" @close="open = false">
    <h2 :id="titleId" class="keys__title">{{ t('shortcuts.heading') }}</h2>
    <p v-if="!on" class="keys__off">
      {{ t('shortcuts.areOff') }}
      <NuxtLink :to="`${localePath('/settings')}#keyboard-shortcuts`" @click="open = false">{{ t('shortcuts.turnOn') }}</NuxtLink>
    </p>
    <p>{{ t('shortcuts.intro') }}</p>
    <dl class="keys__list">
      <div v-for="row in rows" :key="row.what">
        <dt>
          <template v-for="(k, i) in row.keys" :key="k"><template v-if="i > 0">&nbsp;</template><kbd>{{ k }}</kbd></template>
        </dt>
        <dd>{{ row.what }}</dd>
      </div>
    </dl>
    <p class="keys__note">{{ t('shortcuts.typing') }}</p>
    <p v-if="on" class="keys__note">
      {{ t('shortcuts.offNote') }}
      <NuxtLink :to="`${localePath('/settings')}#keyboard-shortcuts`" @click="open = false">{{ t('shortcuts.settingsLink') }}</NuxtLink>
    </p>
    <p class="keys__actions">
      <button type="button" class="btn btn--primary" @click="open = false">{{ t('shortcuts.close') }}</button>
    </p>
  </dialog>
</template>

<style scoped lang="scss">
.keys {
  @include surface;
  max-width: min(32rem, calc(100vw - 2 * #{$space-4}));
  padding: $space-5;
  color: var(--text);

  &::backdrop {
    background: rgb(0 0 0 / 50%);
  }

  > * {
    margin: 0 0 $space-3;
  }

  &__title {
    font-size: $text-lg;
  }

  &__list {
    display: grid;
    gap: $space-2;

    > div {
      display: grid;
      grid-template-columns: minmax(7rem, auto) 1fr;
      gap: $space-3;
      align-items: baseline;
    }

    dd {
      margin: 0;
    }
  }

  &__note {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__off {
    font-weight: 600;
  }

  &__actions {
    margin-bottom: 0;
  }

  kbd {
    display: inline-block;
    min-width: 1.75em;
    padding: 0.1em 0.45em;
    border: 1px solid var(--line, currentcolor);
    border-bottom-width: 2px;
    border-radius: 6px;
    font-family: $font-body;
    font-weight: 700;
    text-align: center;
  }
}
</style>
