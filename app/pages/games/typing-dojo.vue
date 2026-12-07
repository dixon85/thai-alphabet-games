<script setup lang="ts">
definePageMeta({ breadcrumbs: [{ labelKey: 'nav.games', to: '/games' }, { labelKey: 'games.typingDojo.name' }] })
</script>

<template>
  <GamePage game-key="typingDojo">
    <TypingDojo />
  </GamePage>
</template>
