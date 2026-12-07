<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.vowelMatch.name' }] })
</script>

<template>
  <GamePage game-key="vowelMatch">
    <VowelMatch />
  </GamePage>
</template>
