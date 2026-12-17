<script setup lang="ts">
// Above a review page's lists (Stage 6.5.4): how many clips earlier reviews approved, hidden until they change,
// and Show everything to see them again.
defineProps<{ approved: number, shown: number }>()
const showAll = defineModel<boolean>({ required: true })
const { t } = useI18n()
</script>

<template>
  <div v-if="approved" class="review-shown notice">
    <p>{{ t('clipReview.shown.approved', { n: approved }) }}</p>
    <label class="review-shown__toggle">
      <input v-model="showAll" type="checkbox">
      {{ t('clipReview.shown.showAll') }}
    </label>
    <p v-if="!shown" role="status">{{ t('clipReview.shown.nothingNew') }}</p>
  </div>
</template>

<style scoped lang="scss">
.review-shown {
  display: grid;
  gap: $space-2;

  p {
    margin: 0;
  }

  &__toggle {
    display: flex;
    gap: $space-2;
    align-items: center;
    min-height: 44px;
  }
}
</style>
