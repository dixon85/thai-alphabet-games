import type { Ref } from 'vue'
import { phraseId } from '#content/phrases'
import type { Level } from '~/utils/difficulty'
import type { GamePhase } from '~/utils/gameFrame'
import type { TypingPlan, TypingState } from '~/utils/typing'
import { keySound, soundItem, type SoundMode } from '~/utils/typingSound'

/** The space bar's name (เว้นวรรค). */
export const SPACE_ITEM = 'key-space'
/** A pause this long on a space says its name, wherever it isn't said straight away. */
export const SPACE_PAUSE_MS = 1500

export interface TypingVoiceOptions {
  plan: Ref<TypingPlan>
  state: Ref<TypingState>
  phase: Ref<GamePhase>
  level: Ref<Level>
  soundMode: Ref<SoundMode>
  /** True while the round can't be typed: finished or paused. */
  stopped: () => boolean
  /** Letters always said by their full name, never the sound only: a lesson's or set's own letters. */
  fullNames: () => readonly string[]
}

/**
 * Typing Dojo's "Say each key or word": what comes next is said *before* it's typed, which ties the sound to
 * the key. Each new sound cuts off the last, so the voice never falls behind a fast typist.
 * What to say comes with the text (TypingPlan.say): key practice says each key's name as it comes up (ฟอ ฟัน,
 * สะหระ อา, ไม้เอก); words and sentences say each word as it begins. Space and punctuation are silent.
 */
export function useTypingVoice(o: TypingVoiceOptions) {
  const audio = useAudio()
  const on = computed(() => o.soundMode.value !== 'off')
  /** When the last key was pressed, for Auto's sound-only at speed. */
  let lastKeyAt: number | null = null

  // Decode the clips this text will say before they're needed, so each name sounds as its key comes up, not
  // 50–100 ms later (utils/clipPlayer.ts).
  watch([o.plan, o.soundMode], ([plan, mode]) => {
    if (mode === 'off') return
    const ids = new Set<string>()
    for (const s of plan.say) {
      if (s?.kind === 'word') ids.add(phraseId(s.text))
      else if (s) {
        if (mode !== 'sound') ids.add(s.item)
        if (mode !== 'name') ids.add(soundItem(s.item))
      }
    }
    audio.preload(ids)
  }, { immediate: true })

  const canSay = () => on.value && o.phase.value === 'playing' && !o.stopped()

  /** A key's name or sound. `since`: time since the last key press (Auto says only the sound once you're fast). */
  function sayKey(item: string, since: number | null = lastKeyAt === null ? null : Date.now() - lastKeyAt) {
    const sound = keySound(item, o.soundMode.value, since, o.fullNames().includes(item))
    if (sound) void audio.play(sound)
  }

  /** Says what comes next. `again` (after a pause): the word being typed, even part-way through it. */
  function sayNext(again = false) {
    if (!canSay()) return
    const { pos } = o.state.value
    let say = o.plan.value.say[pos] ?? null
    if (!say && again) {
      for (let i = pos; i >= 0 && o.plan.value.text[i] !== ' '; i--) {
        const s = o.plan.value.say[i]
        if (s?.kind === 'word') {
          say = s
          break
        }
      }
    }
    if (!say) return
    if (say.kind === 'word') return void audio.play(phraseId(say.text), say.text)
    // Space only in Guided help (and Keyboard basics, which plays Easy); otherwise only after a pause on it.
    if (say.item === SPACE_ITEM && o.level.value !== 'easy' && !again) return
    sayKey(say.item)
  }

  const position = () => [o.state.value.pos, o.state.value.text, o.phase.value] as const
  watch(position, () => sayNext())

  let spaceTimer: ReturnType<typeof setTimeout> | undefined
  watch(position, () => {
    clearTimeout(spaceTimer)
    const say = o.plan.value.say[o.state.value.pos]
    if (say?.kind !== 'key' || say.item !== SPACE_ITEM || o.level.value === 'easy') return
    spaceTimer = setTimeout(() => {
      if (canSay()) sayKey(SPACE_ITEM, null)
    }, SPACE_PAUSE_MS)
  })
  onBeforeUnmount(() => clearTimeout(spaceTimer))

  return {
    /** Whether keys or words are said at all. */
    on,
    sayNext,
    /** Call on each key press. */
    keyPressed: () => { lastKeyAt = Date.now() },
  }
}
