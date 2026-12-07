<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.letterRain.name' }] })
</script>

<template>
  <GamePage game-key="letterRain">
    <LetterRain />
  </GamePage>
</template>
