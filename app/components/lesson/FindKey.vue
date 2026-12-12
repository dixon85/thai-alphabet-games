<script setup lang="ts">
import type { TypingPart } from '~/utils/typing'
import type { GameOutcome } from '~/composables/useGameSession'
import { fingersFor } from '~/utils/fingers'
import { keyForChar } from '~/utils/kedmanee'
import { displayChar } from '~/utils/thaiText'

// "Find the key": where the new letter or vowel sits on the keyboard and which finger presses it, then a short
// Typing Dojo drill of that key mixed with earlier keys (weakest most often) in three stages whose help fades:
// the key marked, then the keyboard only, then on your own; then two real words. Typing on the screen (a phone),
// there's no finger to teach: no hands, no finger colours, a tip to use both thumbs instead.
const props = defineProps<{ chars: readonly string[], text: readonly TypingPart[], unitId: string, fullNames?: readonly string[] }>()
const emit = defineEmits<{ complete: [outcome: GameOutcome] }>()
const { t } = useI18n()
const { keyName } = useKeyLabels()
const likely = useLikelyInput()
const onScreen = computed(() => likely.value === 'screen')

const typing = ref(false)
const keys = computed(() => props.chars.map((char) => {
  const k = keyForChar(char)
  const fingers = k ? fingersFor(k.code, k.shift) : []
  const finger = fingers.map(f => t('fingers.one', { hand: t(`fingers.${f.hand}`), finger: t(`fingers.${f.finger}`) })).join(` ${t('fingers.and')} `)
  return { char, shown: displayChar(char), key: keyName(char), fingers, finger }
}))
const first = computed(() => keys.value[0])

// Any key starts typing, like Next: after a 0.6 s guard, and that press isn't counted as a typed letter.
const IGNORED = /^(Shift|Control|Alt|Meta|CapsLock|Tab|Escape|F\d+)$/
let ready = false
let guard: ReturnType<typeof setTimeout> | undefined
function onKey(e: KeyboardEvent) {
  if (typing.value || !ready || IGNORED.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target?.closest('a, input, select, textarea') || (target?.closest('button') && (e.key === 'Enter' || e.key === ' '))) return
  e.preventDefault()
  typing.value = true
}
onMounted(() => {
  guard = setTimeout(() => (ready = true), 600)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(guard)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <LazyTypingDojo v-if="typing" mode="lesson" :text="text" :unit-id="unitId" :full-names="fullNames ?? []" :focus-chars="chars" @complete="emit('complete', $event)" />
  <LessonStage v-else>
    <!-- The key is the heading ("า: press K"); the finger is named under the hands picture. -->
    <h2 class="find__keys">
      <span v-for="k in keys" :key="k.char" class="find__key">
        <ThaiText class="find__char">{{ k.shown }}</ThaiText>
        <span>{{ t('lesson.findKeyOn', { key: k.key }) }}</span>
        <span v-if="!onScreen" class="visually-hidden">({{ k.finger }})</span>
      </span>
    </h2>
    <KeyboardKedmanee v-if="first" :interactive="false" :next="first.char" :fingers="!onScreen" />
    <FingerHands v-if="first && !onScreen" :fingers="first.fingers" />
    <p v-else-if="first" class="find__thumbs">{{ t('lesson.findKeyThumbs') }}</p>
    <p class="game__actions">
      <button type="button" class="btn btn--primary" @click="typing = true">{{ t('lesson.findKeyStart') }}</button>
      <span class="find__any">{{ t('lesson.findKeyAnyKey') }}</span>
    </p>
  </LessonStage>
</template>

<style scoped lang="scss">
.find {
  &__keys {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-2 $space-5;
    margin: 0;
    font-size: $text-lg;
  }

  &__key {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
  }

  // Only useful with a physical keyboard.
  &__any {
    display: block;
    color: var(--muted);
    font-size: $text-sm;

    @media (pointer: coarse) {
      display: none;
    }
  }

  &__thumbs {
    margin: 0;
    color: var(--muted);
    text-align: center;
  }

  &__char {
    font-size: $text-2xl;
    font-weight: 700;
  }

}
</style>
