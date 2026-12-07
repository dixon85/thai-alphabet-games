import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import { letterByChar } from '#content/letters'
import type { GameOutcome } from '~/composables/useGameSession'
import SoundQuiz from '~/components/games/SoundQuiz.vue'
import ListeningQuiz from '~/components/games/ListeningQuiz.vue'
import ClassSort from '~/components/games/ClassSort.vue'
import ToneCalculator from '~/components/games/ToneCalculator.vue'
import TypingDojo from '~/components/games/TypingDojo.vue'
import VowelMatch from '~/components/games/VowelMatch.vue'
import { useSettingsStore } from '~/stores/settings'
import { usePlaying } from '~/composables/usePlaying'
import { useProgressStore } from '~/stores/progress'

afterEach(() => {
  vi.useRealTimers()
})

describe('SoundQuiz (lesson mode)', () => {
  it('records each answer and reports the outcome', async () => {
    const w = await mountSuspended(SoundQuiz, { props: { mode: 'lesson', pool: ['ko_kai', 'kho_khai'], count: 2, unitId: 'set-1' } })
    expect(w.find('.game__options').exists()).toBe(false)

    for (let i = 0; i < 2; i++) {
      const glyph = w.find('.game__prompt').text()
      const target = letterByChar.get(glyph)!
      const right = w.findAll('.option').find(b => b.text().includes(target.nameRoman))!
      await right.trigger('click')
      expect(w.text()).toContain('Correct.')
      await w.findAll('button').find(b => b.text() === 'Next')!.trigger('click')
    }

    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.correct).toBe(2)
    expect(outcome.attempts.every(a => a.context === 'lesson' && a.unitId === 'set-1')).toBe(true)
  })

  it('opens on a ready card in freestyle, then shows the board in the same place', async () => {
    const w = await mountSuspended(SoundQuiz)
    expect(w.find('.frame__ready').text()).toContain('Start')
    expect(w.find('.game__prompt').exists()).toBe(false)
    // Options stay folded away until asked for.
    expect(w.find('.game__options').attributes('style')).toContain('display: none')
    await w.find('.frame__summary button').trigger('click')
    expect(w.find('.game__options').attributes('style') ?? '').not.toContain('display: none')

    await w.find('.frame__start').trigger('click')
    expect(w.find('.frame__ready').exists()).toBe(false)
    expect(w.find('.game__prompt').exists()).toBe(true)
  })

  it('remembers its difficulty between visits, and says what the level means', async () => {
    const first = await mountSuspended(SoundQuiz)
    await first.findAll('.level .chip').find(c => c.text() === 'Expert')!.trigger('click')
    expect(first.find('.level__desc').text()).toContain('pick the letter from 6')
    first.unmount()
    const second = await mountSuspended(SoundQuiz)
    expect(second.find('.frame__summary').text()).toContain('Expert')
    // Expert: name only (no picture), 6 choices.
    await second.find('.frame__start').trigger('click')
    expect(second.findAll('.option')).toHaveLength(6)
    expect(second.find('.picture-word').exists()).toBe(false)
    useSettingsStore().reset()
  })

  it('keeps a separate best score for each difficulty', () => {
    const progress = useProgressStore()
    progress.recordFreestyle('sound-quiz', 'easy', 9)
    progress.recordFreestyle('sound-quiz', 'hard', 6)
    expect(progress.bestFor('sound-quiz', 'easy')).toBe(9)
    expect(progress.hardestBest('sound-quiz', ['expert', 'hard', 'medium', 'easy'])).toEqual({ level: 'hard', value: 6 })
    progress.reset()
  })

  it('keeps typing bests apart by input method', () => {
    const progress = useProgressStore()
    progress.recordFreestyle('letter-rain', 'hard', 40, 'keys')
    expect(progress.recordFreestyle('letter-rain', 'hard', 12, 'screen')).toBe(true)
    expect(progress.bestFor('letter-rain', 'hard', 'keys')).toBe(40)
    expect(progress.bestFor('letter-rain', 'hard', 'screen')).toBe(12)
    expect(progress.hardestBest('letter-rain', ['expert', 'hard'], 'screen')).toEqual({ level: 'hard', value: 12 })
    progress.recordFreestyle('typing-dojo', 'top/medium', 20, 'keys')
    expect(progress.hasBestFor('typing-dojo', 'top/')).toBe(true)
    expect(progress.hasBestFor('typing-dojo', 'home/')).toBe(false)
    progress.reset()
  })

  it('shows a game bar while playing, and Quit returns to the ready card without saving', async () => {
    const w = await mountSuspended(SoundQuiz)
    await w.find('.frame__start').trigger('click')
    expect(w.find('.bar').text()).toContain('1 of 10')
    expect(usePlaying().value).toBe(true)
    await w.find('.bar button[aria-label="Quit"]').trigger('click')
    expect(w.find('.frame__ready').exists()).toBe(true)
    expect(usePlaying().value).toBe(false)
    expect(w.emitted('complete')).toBeUndefined()
  })

  it('starts straight away in lessons', async () => {
    const w = await mountSuspended(SoundQuiz, { props: { mode: 'lesson', pool: ['ko_kai', 'kho_khai'], count: 2 } })
    expect(w.find('.frame__ready').exists()).toBe(false)
  })
})

describe('ListeningQuiz', () => {
  it('explains when the device has no Thai voice', async () => {
    const w = await mountSuspended(ListeningQuiz, { props: { pool: ['ko_kai', 'kho_khai', 'ngo_ngu', 'cho_chan'] } })
    await nextTick()
    expect(w.text()).toContain('no Thai voice')
  })
})

describe('ClassSort (lesson mode)', () => {
  it('moves on after a right answer and waits after a wrong one', async () => {
    vi.useFakeTimers()
    const w = await mountSuspended(ClassSort, { props: { mode: 'lesson', pool: ['ko_kai'], count: 2, showHelp: false } })
    const buttons = () => w.findAll('.class-button')

    await buttons()[2]!.trigger('click') // low: wrong
    expect(w.text()).toContain('Not quite.')
    await w.findAll('button').find(b => b.text() === 'Next')!.trigger('click')

    await buttons()[0]!.trigger('click') // mid: right
    vi.advanceTimersByTime(1000)
    await nextTick()

    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.total).toBe(2)
    expect(outcome.correct).toBe(1)
  })

  it('puts a space between the Thai letter and its name, and adds the memory line after a mistake', async () => {
    const w = await mountSuspended(ClassSort, { props: { mode: 'lesson', pool: ['ko_kai'], count: 1 } })
    await w.findAll('.class-button')[2]!.trigger('click') // low: wrong
    const text = w.find('.feedback').text()
    expect(text).toContain('ก gɔɔ gài · mid class')
    // No Thai character directly followed by a Latin letter, anywhere in the feedback.
    expect(text).not.toMatch(/[\u0E00-\u0E7F][A-Za-zɔɛəʉ]/u)
    // The chant sits below the buttons, with ไก่ / gài highlighted and its Paiboon+ underneath.
    const hint = w.find('.chant-hint')
    expect(hint.text()).toContain('Remember:')
    expect(hint.findAll('mark').map(m => m.text())).toEqual(['ไก่', 'gài'])
    expect(hint.text()).toContain('(dèk dtaai)')
  })

  it('moves on with any key after a short pause, but not straight away', async () => {
    vi.useFakeTimers()
    const w = await mountSuspended(ClassSort, { props: { mode: 'lesson', pool: ['ko_kai'], count: 2, showHelp: false } })
    await w.findAll('.class-button')[2]!.trigger('click') // wrong
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }))
    await nextTick()
    expect(w.text()).toContain('Not quite.')
    vi.advanceTimersByTime(700)
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 700)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }))
    await nextTick()
    expect(w.text()).not.toContain('Not quite.')
    vi.restoreAllMocks()
  })

  it('never offers the timed challenge in lessons', async () => {
    const w = await mountSuspended(ClassSort, { props: { mode: 'lesson', pool: ['ko_kai'], count: 1 } })
    expect(w.text()).not.toContain('challenge')
  })
})

describe('ToneCalculator', () => {
  it('walks through class, live/dead, mark and tone for กา', async () => {
    const w = await mountSuspended(ToneCalculator, { props: { mode: 'lesson', pool: ['gaa'], count: 1, level: 1 } })
    await w.findAll('.class-button')[0]!.trigger('click') // mid
    await w.findAll('.option').find(b => b.text().includes('Live'))!.trigger('click')
    await w.findAll('.option').find(b => b.text().includes('No tone mark'))!.trigger('click')
    await w.findAll('.option').find(b => b.text().includes('Mid tone'))!.trigger('click')
    expect(w.text()).toContain('Mid class + live + no tone mark = mid tone.')
    await w.findAll('button').find(b => b.text() === 'Next')!.trigger('click')
    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.correct).toBe(1)
  })

  it('stops at a wrong step and shows the rule', async () => {
    const w = await mountSuspended(ToneCalculator, { props: { mode: 'lesson', pool: ['khaa_leg'], count: 1, level: 1 } })
    await w.findAll('.class-button')[0]!.trigger('click') // mid: wrong, ข is high
    expect(w.text()).toContain('High class + live + no tone mark = rising tone.')
    expect(w.text()).toContain('ข is high class.')
  })
})

describe('TypingDojo', () => {
  it('types with mapped physical keys and grades consonants on the first keystroke', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' }, attachTo: document.body })
    const press = (code: string, key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key }))
    press('KeyF', 'f') // ด: wrong
    press('KeyD', 'd') // ก
    press('KeyK', 'k') // า
    await nextTick()
    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.attempts).toEqual([expect.objectContaining({ itemId: 'ko_kai', correct: false, game: 'typing-dojo' })])
    w.unmount()
  })

  it('pauses with Esc and when the tab is hidden, ignoring keys while paused', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' }, attachTo: document.body })
    const press = (code: string, key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }))
    press('Escape', 'Escape')
    await nextTick()
    expect(w.find('.pause').exists()).toBe(true)
    expect(w.find('.game__stage--paused').exists()).toBe(true)
    press('KeyD', 'd') // ignored while paused
    press('Escape', 'Escape')
    await nextTick()
    expect(w.find('.pause').exists()).toBe(false)
    // A hidden tab pauses too, and says why.
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await nextTick()
    expect(w.find('.pause__why').text()).toContain('another tab')
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    await w.find('.pause .btn--primary').trigger('click')
    press('KeyD', 'd')
    press('KeyK', 'k')
    await nextTick()
    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.attempts).toEqual([expect.objectContaining({ itemId: 'ko_kai', correct: true })])
    w.unmount()
  })

  it('pauses itself after 2 minutes without typing', async () => {
    vi.useFakeTimers()
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' }, attachTo: document.body })
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' }))
    vi.advanceTimersByTime(119_000)
    await nextTick()
    expect(w.find('.pause').exists()).toBe(false)
    vi.advanceTimersByTime(2_000)
    await nextTick()
    expect(w.find('.pause__why').text()).toContain('2 minutes')
    w.unmount()
  })

  it('ignores Latin letters from a phone keyboard instead of marking them wrong', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' } })
    const input = w.find('.device__input')
    await input.setValue('d')
    expect(w.text()).toContain('Latin letters')
    await input.setValue('ก')
    await input.setValue('า')
    const [[outcome]] = w.emitted('complete') as [[GameOutcome]]
    expect(outcome.attempts).toEqual([expect.objectContaining({ itemId: 'ko_kai', correct: true })])
  })

  it('asks before quitting a long text of your own', async () => {
    const w = await mountSuspended(TypingDojo)
    await w.find('.frame__summary button').trigger('click')
    await w.find('#custom-text').setValue('กา '.repeat(20))
    await w.find('.custom').trigger('submit')
    await w.find('.bar button[aria-label="Quit"]').trigger('click')
    expect(w.find('.frame__confirm').text()).toContain('Leave this round?')
    await w.findAll('.frame__confirm button').find(b => b.text() === 'Keep going')!.trigger('click')
    expect(w.find('.frame__ready').exists()).toBe(false)
  })

  // Play as if on a computer (keys) or a phone (screen), without waiting for the browser to decide.
  const useInput = (method: 'keys' | 'screen') => {
    useState('likely-input-decided').value = true
    useState('likely-input').value = method
  }
  const press = (code: string, key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key }))

  it('opens on the first lesson without a best, as a drop-down', async () => {
    const progress = useProgressStore()
    progress.recordFreestyle('typing-dojo', 'home/easy', 20, 'keys')
    const w = await mountSuspended(TypingDojo)
    await w.find('.frame__summary button').trigger('click')
    expect((w.find('#td-lesson').element as HTMLSelectElement).value).toBe('top')
    progress.reset()
    w.unmount()
  })

  it('names and repeats the lesson actually played, even when its best moves the default on', async () => {
    useSettingsStore().reset()
    useProgressStore().reset()
    const w = await mountSuspended(TypingDojo)
    await w.find('.frame__start').trigger('click')
    // Type the whole Home row drill on the on-screen keyboard: every key right, so a best is set.
    const text = () => w.find('.target').attributes('aria-label')!.replace('Text to type: ', '')
    const tap = async (char: string) => {
      const btn = char === ' ' ? w.find('.kb .key--space') : w.findAll('.kb__full button').find(b => (b.attributes('aria-label') ?? '').startsWith(`${char},`))
      await btn!.trigger('click')
    }
    for (const char of text()) await tap(char)
    expect(w.find('.result').text()).toContain('Home row, Easy')
    expect(useProgressStore().hasBestFor('typing-dojo', 'home/')).toBe(true)
    await w.findAll('.result button').find(b => b.text() === 'Next round')!.trigger('click')
    expect([...text()].every(c => c === ' ' || 'ฟหกดเ้่าสวง'.includes(c))).toBe(true)
    useProgressStore().reset()
    w.unmount()
  })

  it('on Easy with a keyboard, lights the key, names it and shows the finger', async () => {
    useInput('keys')
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' } })
    expect(w.find('.hint').text()).toContain('press D')
    expect(w.find('.hands__label').text()).toBe('Left middle finger')
    expect(w.find('.kb .is-next').exists()).toBe(true)
    expect(w.find('.kb .finger--index').exists()).toBe(true)
    w.unmount()
  })

  it('on Hard with a keyboard, hides the keyboard and names the key only after a mistake', async () => {
    useInput('keys')
    useSettingsStore().setGameOption('typing-dojo', 'level', 'hard')
    const w = await mountSuspended(TypingDojo, { attachTo: document.body })
    await w.find('.frame__start').trigger('click')
    expect(w.find('.kb').exists()).toBe(false)
    expect(w.find('.hint').text()).toBe('')
    press('Space', ' ') // the drill never starts with a space: a mistake
    await nextTick()
    expect(w.find('.hint').text()).toContain('press')
    useSettingsStore().reset()
    w.unmount()
  })

  it('on Expert, a mistake must be deleted with Backspace before typing on', async () => {
    useInput('screen')
    useSettingsStore().setGameOption('typing-dojo', 'level', 'expert')
    const w = await mountSuspended(TypingDojo, { attachTo: document.body })
    await w.find('.frame__start').trigger('click')
    expect(w.find('.kb .is-next').exists()).toBe(false)
    await w.find('.kb .key--space').trigger('click') // the drill never starts with a space: a mistake
    expect(w.find('.target__pending').exists()).toBe(true)
    expect(w.find('.hint').text()).toContain('Backspace')
    await w.find('.kb button[aria-label="Backspace"]').trigger('click')
    expect(w.find('.target__pending').exists()).toBe(false)
    useSettingsStore().reset()
    w.unmount()
  })

  it('accepts taps on the on-screen keyboard', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'ก' } })
    await w.find('.kb__full button[aria-label="ก, key D"]').trigger('click')
    expect(w.emitted('complete')).toHaveLength(1)
  })
})

describe('VowelMatch', () => {
  it('shows the vowel written on ก', async () => {
    const w = await mountSuspended(VowelMatch, { props: { mode: 'lesson', pool: ['sara_aa'], count: 1 } })
    expect(w.find('.game__prompt').text()).toBe('กา')
  })
})

describe('Tone mark answers', () => {
  it('sit on the dotted circle, never on a bracket', async () => {
    const w = await mountSuspended(ToneCalculator, { props: { mode: 'lesson', pool: ['gaa'], count: 1, level: 3 } })
    await w.findAll('.class-button')[0]!.trigger('click')
    await w.findAll('.option').find(b => b.text().includes('Live'))!.trigger('click')
    const marks = w.findAll('.option').map(b => b.text())
    expect(marks.some(m => m.includes('◌่'))).toBe(true)
    expect(marks.join(' ')).not.toMatch(/\(.\)/u)
  })
})
