<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.listeningQuiz.name' }] })
</script>

<template>
  <GamePage game-key="listeningQuiz">
    <ListeningQuiz />
  </GamePage>
</template>
