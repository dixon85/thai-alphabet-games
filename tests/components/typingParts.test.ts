import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { phraseId } from '#content/phrases'
import type { Level } from '~/utils/difficulty'
import type { GamePhase } from '~/utils/gameFrame'
import { newTypingState, typingPlan, type TypingText } from '~/utils/typing'
import type { SoundMode } from '~/utils/typingSound'
import { KEEP, useDeviceKeyboard } from '~/composables/useDeviceKeyboard'
import { SPACE_ITEM, SPACE_PAUSE_MS, useTypingVoice } from '~/composables/useTypingVoice'
import { WEAKEST, WEAKEST_AFTER, useTypingLessonChoice } from '~/composables/useTypingLessonChoice'

// Stage 6.1: the parts of Typing Dojo that moved out of the component (its own tests cover them together).

const { played, preloaded } = vi.hoisted(() => ({ played: [] as string[], preloaded: [] as string[][] }))
mockNuxtImport('useAudio', () => () => ({
  play: async (id: string) => {
    played.push(id)
    return 'recording'
  },
  preload: (ids: Set<string>) => preloaded.push([...ids]),
}))

/** Runs a composable inside a mounted component, so its watchers and lifecycle hooks work. */
async function withSetup<T>(setup: () => T): Promise<T> {
  let result!: T
  await mountSuspended(defineComponent({ setup: () => { result = setup(); return () => h('div') } }))
  return result
}

afterEach(() => {
  played.length = 0
  preloaded.length = 0
  vi.useRealTimers()
})

describe('useTypingVoice', () => {
  async function voiceFor(source: TypingText, o: { mode?: SoundMode, level?: Level, phase?: GamePhase, fullNames?: string[] } = {}) {
    const plan = ref(typingPlan(source))
    const state = ref(newTypingState(plan.value.text))
    const phase = ref<GamePhase>(o.phase ?? 'playing')
    const stopped = ref(false)
    const level = ref<Level>(o.level ?? 'easy')
    const soundMode = ref<SoundMode>(o.mode ?? 'auto')
    const voice = await withSetup(() => useTypingVoice({ plan, state, phase, level, soundMode, stopped: () => stopped.value, fullNames: () => o.fullNames ?? [] }))
    const moveTo = async (pos: number) => {
      state.value = { ...state.value, pos }
      await flushPromises()
    }
    return { voice, plan, state, phase, stopped, soundMode, moveTo }
  }
  const keyAt = (plan: { value: { say: ({ kind: string, item?: string } | null)[] } }, pos: number) => plan.value.say[pos]!.item!

  it('loads the names and sounds it will need, as the mode asks', async () => {
    const { plan, soundMode } = await voiceFor('กด', { mode: 'auto' })
    const ko = keyAt(plan, 0)
    expect(preloaded.at(-1)).toEqual(expect.arrayContaining([ko, `sound-${ko}`]))
    soundMode.value = 'name'
    await flushPromises()
    expect(preloaded.at(-1)).toContain(ko)
    expect(preloaded.at(-1)).not.toContain(`sound-${ko}`)
    soundMode.value = 'sound'
    await flushPromises()
    expect(preloaded.at(-1)).toEqual(expect.arrayContaining([`sound-${ko}`]))
    expect(preloaded.at(-1)).not.toContain(ko)
    const before = preloaded.length
    soundMode.value = 'off'
    await flushPromises()
    expect(preloaded).toHaveLength(before)
  })

  it('loads each word of a sentence', async () => {
    await voiceFor([{ text: 'กา ดี', say: 'words', words: ['กา', 'ดี'] }])
    expect(preloaded.at(-1)).toEqual([phraseId('กา'), phraseId('ดี')])
  })

  it('says each key as it comes up, and nothing when off, paused or not playing', async () => {
    const { voice, plan, moveTo, stopped, phase, soundMode } = await voiceFor('กดก')
    expect(voice.on.value).toBe(true)
    await moveTo(1)
    expect(played).toEqual([keyAt(plan, 1)])
    stopped.value = true
    await moveTo(2)
    stopped.value = false
    phase.value = 'ready'
    voice.sayNext()
    soundMode.value = 'off'
    phase.value = 'playing'
    voice.sayNext()
    expect(played).toHaveLength(1)
    expect(voice.on.value).toBe(false)
  })

  it('says the sound only once typing is faster than the name, except for the lesson\'s own letters', async () => {
    const { voice, plan, moveTo } = await voiceFor('กดก', { fullNames: [] })
    voice.keyPressed()
    await moveTo(1)
    expect(played).toEqual([`sound-${keyAt(plan, 1)}`])
    const own = await voiceFor('กดก', { fullNames: ['ko_kai', 'do_dek'] })
    own.voice.keyPressed()
    await own.moveTo(1)
    expect(played.at(-1)).toBe(keyAt(own.plan, 1))
  })

  it('after a pause, says the word being typed again', async () => {
    const { voice, moveTo } = await voiceFor([{ text: 'กา ดี', say: 'words', words: ['กา', 'ดี'] }])
    await moveTo(1)
    expect(played).toEqual([])
    voice.sayNext(true)
    expect(played).toEqual([phraseId('กา')])
  })

  it('names a space straight away only in Guided help, otherwise after a pause on it', async () => {
    vi.useFakeTimers()
    const hard = await voiceFor('ก ด', { level: 'hard' })
    expect(hard.plan.value.say[1]).toEqual({ kind: 'key', item: SPACE_ITEM })
    await hard.moveTo(1)
    expect(played).toEqual([])
    vi.advanceTimersByTime(SPACE_PAUSE_MS)
    expect(played).toEqual([SPACE_ITEM])
    played.length = 0
    const easy = await voiceFor('ก ด', { level: 'easy' })
    await easy.moveTo(1)
    expect(played).toEqual([SPACE_ITEM])
  })
})

describe('useDeviceKeyboard', () => {
  async function phone() {
    const input = ref(document.createElement('input'))
    const typed: string[] = []
    let deleted = 0
    const kb = await withSetup(() => useDeviceKeyboard({ input, type: c => typed.push(c), backspace: () => deleted++ }))
    const send = (value: string) => {
      input.value.value = value
      kb.onInput({ target: input.value } as unknown as Event)
    }
    return { kb, input, typed, send, deleted: () => deleted }
  }

  it('types Thai from the phone keyboard and treats an emptied box as Backspace', async () => {
    const { kb, input, typed, send, deleted } = await phone()
    kb.open()
    expect(input.value.value).toBe(KEEP)
    send(`${KEEP}ก `)
    expect(typed).toEqual(['ก', ' '])
    expect(input.value.value).toBe(KEEP)
    send('')
    expect(deleted()).toBe(1)
  })

  it('ignores Latin letters and shows the tip until Thai is typed', async () => {
    useSettingsStore().reset()
    const { kb, typed, send } = await phone()
    send(`${KEEP}d`)
    expect(typed).toEqual([])
    expect(kb.latinTyped.value).toBe(true)
    expect(kb.showTip.value).toBe(true)
    send(`${KEEP}ด`)
    expect(kb.latinTyped.value).toBe(false)
  })

  it('shows the tip the first time the keyboard opens, then only on request', async () => {
    useSettingsStore().reset()
    const { kb } = await phone()
    kb.active.value = true
    expect(kb.showTip.value).toBe(true)
    kb.onBlur()
    expect(kb.tipWasSeen.value).toBe(true)
    kb.active.value = true
    expect(kb.showTip.value).toBe(false)
    kb.tipOpen.value = true
    expect(kb.showTip.value).toBe(true)
    useSettingsStore().reset()
  })
})

describe('useTypingLessonChoice', () => {
  const typingAttempts = (n: number, missed: string[]) => Array.from({ length: n }, (_, i) => ({
    id: `a${i}`, itemId: missed[i % missed.length]!, game: 'typing-dojo' as const, context: 'freestyle' as const, unitId: null, correct: false, at: i,
  }))

  it('offers the first lesson without a best until enough typing shows the weakest letters', async () => {
    useSettingsStore().reset()
    const progress = useProgressStore()
    progress.reset()
    const choice = await withSetup(() => useTypingLessonChoice(ref(true), 'home'))
    expect(choice.lesson.value).toBe('home')
    expect(choice.options.value.map(o => o.value)).not.toContain(WEAKEST)

    progress.data.attempts = typingAttempts(WEAKEST_AFTER, ['ko_kai', 'do_dek', 'so_suea'])
    expect(choice.lesson.value).toBe(WEAKEST)
    expect(choice.options.value[0]).toEqual({ value: WEAKEST, label: 'Practise my weakest' })
    const round = choice.textFor(WEAKEST)
    expect(round.id).toBe(WEAKEST)
    expect(JSON.stringify(round.text)).toMatch(/[กดส]/)

    // Picked, then the weak letters go (a reset): back to the first lesson without a best.
    choice.lesson.value = WEAKEST
    progress.reset()
    expect(choice.lesson.value).toBe('home')
    expect(choice.textFor(WEAKEST).id).toBe('home')
    useSettingsStore().reset()
  })

  it('plays a lesson by id, and the first lesson for an unknown one', async () => {
    const choice = await withSetup(() => useTypingLessonChoice(ref(false), 'top'))
    expect(choice.lesson.value).toBe('top')
    expect(choice.textFor('bottom').id).toBe('bottom')
    expect(choice.textFor('nope').id).toBe('home')
  })
})
