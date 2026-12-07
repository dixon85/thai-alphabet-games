<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.soundQuiz.name' }] })
</script>

<template>
  <GamePage game-key="soundQuiz">
    <SoundQuiz />
  </GamePage>
</template>
