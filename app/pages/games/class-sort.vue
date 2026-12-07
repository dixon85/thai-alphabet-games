<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.classSort.name' }] })
</script>

<template>
  <GamePage game-key="classSort">
    <ClassSort />
  </GamePage>
</template>
