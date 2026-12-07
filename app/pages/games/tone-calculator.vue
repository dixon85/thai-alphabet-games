<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.toneCalculator.name' }] })
</script>

<template>
  <GamePage game-key="toneCalculator">
    <ToneCalculator />
  </GamePage>
</template>
