<script setup lang="ts">
// Something that only makes sense with a keyboard: a key hint, "or press any key", the shortcuts button
// (Stage 6.4). In the page's first HTML it follows the screen (shown with a mouse or trackpad, hidden on a touch
// screen), so nothing appears or moves as the page loads; in the browser, useShowKeys decides: shown while
// shortcuts are on and a keyboard is likely (from the start on a computer, after a real key press on a tablet).
// `shortcut: false` for keys that work whatever Settings → Keyboard shortcuts says (Esc, Tab and Enter).
const props = withDefaults(defineProps<{ as?: string, shortcut?: boolean }>(), { as: 'span', shortcut: true })
const show = useShowKeys({ shortcut: () => props.shortcut })
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const state = computed(() => (!mounted.value ? 'auto' : show.value ? 'on' : 'off'))
</script>

<template>
  <component :is="as" class="keys-only" :data-keys="state">
    <slot />
  </component>
</template>
