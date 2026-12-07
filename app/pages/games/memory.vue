<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.memory.name' }] })
</script>

<template>
  <GamePage game-key="memory">
    <MemoryMatch />
  </GamePage>
</template>
