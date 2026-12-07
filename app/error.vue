<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const localePath = useLocalePath()

const notFound = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: () => (notFound.value ? t('error.title') : t('error.generic')),
  robots: 'noindex, nofollow',
})
</script>

<template>
  <NuxtLayout>
    <article class="prose">
      <h1>{{ notFound ? t('error.heading') : t('error.generic') }}</h1>
      <p v-if="notFound">{{ t('error.body') }}</p>
      <p>
        <NuxtLink class="btn btn--primary" :to="localePath('/')" @click="clearError()">{{ t('error.home') }}</NuxtLink>
      </p>
    </article>
  </NuxtLayout>
</template>
