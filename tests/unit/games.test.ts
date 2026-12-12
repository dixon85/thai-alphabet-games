import { describe, expect, it } from 'vitest'
import { letterById, letters, sameSoundIds } from '#content/letters'
import { syllables } from '#content/syllables'
import { vowelById } from '#content/vowels'
import { effectiveClass, isLive, toneOf } from '#shared/utils/tone'
import content from '../../i18n/locales/en/content.json'
import { letterDistractors, letterQuestions, matchableVowels, memoryBoard, pickTargets, vowelLabel, vowelOnConsonant, vowelQuestions } from '~/utils/questions'
import { accuracy, activeTime, consonantResults, deleteBack, lessonText, newTypingState, pauseClock, resumeClock, typeableText, typeChar, typingLessons, typingPlan, wpm } from '~/utils/typing'
import { seeded, spreadOut } from '~/utils/random'

describe('Tone Calculator syllables', () => {
  it.each(syllables.map(s => [s.thai, s]))('%s has the tone the rules give', (_, s) => {
    const letter = letterById.get(s.letterId)!
    const cls = effectiveClass(letter.class, s.leading)
    expect(toneOf({ cls, live: isLive(s.length, s.final), length: s.length, mark: s.mark })).toBe(s.tone)
  })

  it('starts each syllable with its stated consonant and uses the right mark', () => {
    const markChar = { ek: '่', tho: '้', tri: '๊', chattawa: '๋' } as const
    for (const s of syllables) {
      const letter = letterById.get(s.letterId)!
      expect(s.thai.includes(letter.char), s.thai).toBe(true)
      if (s.mark === 'none') expect(/[่้๊๋]/.test(s.thai), s.thai).toBe(false)
      else expect(s.thai.includes(markChar[s.mark]), s.thai).toBe(true)
      if (s.leading) expect(s.level, s.thai).toBe(3)
    }
  })

  it('has a meaning for every syllable and enough at each level', () => {
    for (const s of syllables) expect(content.content.syllable[s.id as keyof typeof content.content.syllable], s.id).toBeTruthy()
    for (const level of [1, 2, 3]) expect(syllables.filter(s => s.level === level).length).toBeGreaterThanOrEqual(10)
  })
})

describe('pickTargets', () => {
  const noRepeats = (targets: string[]) => targets.every((t, i) => i === 0 || t !== targets[i - 1])

  it('asks the new letter first, then a bit under half the time', () => {
    const targets = pickTargets({ pool: letters.map(l => l.id), focus: ['ko_kai'], count: 400, rng: seeded(3) })
    expect(targets[0]).toBe('ko_kai')
    const share = targets.filter(t => t === 'ko_kai').length / targets.length
    expect(share).toBeGreaterThan(0.35)
    expect(share).toBeLessThan(0.5)
  })
  it('never asks the same letter twice running (Stage 6.3), new or not', () => {
    for (let seed = 1; seed < 200; seed++) {
      expect(noRepeats(pickTargets({ pool: ['ko_kai', 'kho_khai', 'ngo_ngu', 'cho_chan'], focus: ['ko_kai'], count: 12, rng: seeded(seed) })), `seed ${seed}`).toBe(true)
      expect(noRepeats(pickTargets({ pool: ['a', 'b', 'c'], weak: ['c'], count: 30, rng: seeded(seed) })), `seed ${seed}`).toBe(true)
    }
  })
  it('alternates when the pool is the new letter and one other (lesson 2)', () => {
    for (let seed = 1; seed < 50; seed++) {
      const targets = pickTargets({ pool: ['ko_kai', 'kho_khai'], focus: ['kho_khai'], count: 5, rng: seeded(seed) })
      expect(targets).toEqual(['kho_khai', 'ko_kai', 'kho_khai', 'ko_kai', 'kho_khai'])
    }
  })
  it('keeps several new items apart too, and never three new ones running', () => {
    for (let seed = 1; seed < 100; seed++) {
      const targets = pickTargets({ pool: ['a', 'b', 'c', 'd'], focus: ['a', 'b'], count: 20, rng: seeded(seed) })
      expect(noRepeats(targets)).toBe(true)
      targets.forEach((t, i) => i >= 2 && expect([targets[i - 2], targets[i - 1], t].every(x => x === 'a' || x === 'b')).toBe(false))
    }
  })
  it('repeats only when the pool is a single item (the first lesson)', () => {
    expect(pickTargets({ pool: ['ko_kai'], focus: ['ko_kai'], count: 3 })).toEqual(['ko_kai', 'ko_kai', 'ko_kai'])
    expect(pickTargets({ pool: ['ko_kai'], count: 2 })).toEqual(['ko_kai', 'ko_kai'])
    expect(pickTargets({ pool: [], count: 2 })).toEqual([])
  })
  it('asks weak letters more often among the rest', () => {
    const targets = pickTargets({ pool: ['ko_kai', 'kho_khai', 'ngo_ngu', 'cho_chan'], focus: ['ko_kai'], weak: ['cho_chan'], count: 600, rng: seeded(4) })
    const n = (id: string) => targets.filter(t => t === id).length
    expect(n('cho_chan')).toBeGreaterThan(n('kho_khai') * 1.8)
  })
  it('keeps every choice game\'s questions apart (Sound Quiz, Listening Quiz, Vowel Match)', () => {
    for (let seed = 1; seed < 50; seed++) {
      const ls = letterQuestions({ pool: ['ko_kai', 'kho_khai', 'kho_khwai'], focus: ['kho_khwai'], count: 8, rng: seeded(seed) }).map(q => q.targetId)
      const vs = vowelQuestions({ pool: ['sara_aa', 'sara_a', 'sara_ii'], focus: ['sara_ii'], count: 8, rng: seeded(seed) }).map(q => q.targetId)
      expect(noRepeats(ls)).toBe(true)
      expect(noRepeats(vs)).toBe(true)
    }
  })
})

describe('spreadOut', () => {
  const noRepeats = (xs: string[]) => xs.every((x, i) => i === 0 || x !== xs[i - 1])
  it('keeps the same items, never two alike running when that\'s possible', () => {
    const mixes = [['a', 'a', 'a', 'b', 'b', 'c'], ['a', 'a', 'a', 'b', 'c', 'd'], ['a', 'b', 'a', 'b'], ['a', 'a', 'a', 'b', 'b']]
    for (const mix of mixes) {
      for (let seed = 0; seed < 200; seed++) {
        const out = spreadOut(mix, seeded(seed))
        expect([...out].sort()).toEqual([...mix].sort())
        expect(noRepeats(out), `${mix.join('')} seed ${seed}: ${out.join('')}`).toBe(true)
      }
    }
  })
  it('spreads items as far as it can when one is more than half', () => {
    const out = spreadOut(['a', 'a', 'a', 'a', 'b'], seeded(1))
    expect(out.filter((x, i) => i > 0 && x === out[i - 1])).toHaveLength(2)
  })
  it('varies the order', () => {
    const orders = new Set(Array.from({ length: 30 }, (_, seed) => spreadOut(['a', 'a', 'b', 'c', 'd'], seeded(seed)).join('')))
    expect(orders.size).toBeGreaterThan(5)
  })
  it('handles nothing and one item', () => {
    expect(spreadOut([])).toEqual([])
    expect(spreadOut(['a'])).toEqual(['a'])
  })
})

describe('letterDistractors', () => {
  it('never offers same-sound letters in the Listening Quiz', () => {
    const target = letterById.get('kho_khwai')!
    for (let seed = 0; seed < 50; seed++) {
      const d = letterDistractors(target, { excludeSameSound: true, includeObsolete: true, rng: seeded(seed) })
      expect(d).toHaveLength(3)
      for (const id of sameSoundIds(target)) expect(d).not.toContain(id)
      expect(d).not.toContain(target.id)
    }
  })
  it('uses look-alikes first in look-alike mode', () => {
    const d = letterDistractors(letterById.get('bo_baimai')!, { lookAlike: true, rng: seeded(1) })
    expect(d).toContain('po_pla')
    expect(d).toContain('so_ruesi')
  })
  it('leaves out obsolete letters unless asked', () => {
    for (let seed = 0; seed < 30; seed++) {
      const d = letterDistractors(letterById.get('kho_khai')!, { rng: seeded(seed) })
      expect(d.some(id => letterById.get(id)!.obsolete)).toBe(false)
    }
  })
  it('builds questions whose options include the target once', () => {
    const qs = letterQuestions({ pool: ['ko_kai', 'kho_khai'], count: 10, rng: seeded(2) })
    for (const q of qs) {
      expect(q.optionIds.filter(id => id === q.targetId)).toHaveLength(1)
      expect(new Set(q.optionIds).size).toBe(4)
    }
  })
})

describe('Vowel Match', () => {
  it('writes vowels on ก', () => {
    expect(vowelOnConsonant(vowelById.get('sara_aa')!)).toBe('กา')
    expect(vowelOnConsonant(vowelById.get('sara_ooe')!)).toBe('เกอ')
    expect(vowelOnConsonant(vowelById.get('sara_uue')!)).toBe('กือ')
  })
  it('never shows two options with the same sound and length', () => {
    const qs = vowelQuestions({ pool: matchableVowels.map(v => v.id), count: 100, rng: seeded(9) })
    for (const q of qs) {
      const labels = q.optionIds.map(id => vowelLabel(vowelById.get(id)!))
      expect(new Set(labels).size).toBe(labels.length)
      expect(q.optionIds).toContain(q.targetId)
    }
  })
})

describe('memoryBoard', () => {
  it('has each letter as a glyph and a picture', () => {
    const board = memoryBoard(letters.map(l => l.id), 8, seeded(4))
    expect(board).toHaveLength(16)
    const ids = new Set(board.map(c => c.letterId))
    expect(ids.size).toBe(8)
    for (const id of ids) expect(board.filter(c => c.letterId === id).map(c => c.face).sort()).toEqual(['glyph', 'picture'])
  })
})

describe('typing engine', () => {
  it('advances on the right character, counts first-try misses, and finishes', () => {
    let s = newTypingState('กา')
    let r = typeChar(s, 'ด', 1000)
    expect(r.result).toBe('wrong')
    s = r.state
    r = typeChar(s, 'ก', 2000)
    s = r.state
    r = typeChar(s, 'า', 3000)
    expect(r.result).toBe('done')
    expect(accuracy(r.state)).toBe(0.5)
    expect(consonantResults(r.state)).toEqual([{ letterId: 'ko_kai', correct: false }])
  })
  it('handles a cluster that takes several keystrokes (น้ำ)', () => {
    let s = newTypingState('น้ำ')
    for (const c of ['น', '้', 'ำ']) s = typeChar(s, c, 0).state
    expect(s.finishedAt).not.toBeNull()
  })
  it('works out words per minute over typing time', () => {
    let s = newTypingState('กากากากากา') // 10 characters = 2 words
    ;[...s.text].forEach((c, i) => (s = typeChar(s, c, (i * 60000) / 9).state))
    expect(wpm(s, 60000)).toBe(2)
  })
  it('counts a gap between keys as 10 s at most, and never counts paused time', () => {
    let s = newTypingState('กาาา')
    s = typeChar(s, 'ก', 0).state
    s = typeChar(s, 'า', 5000).state // 5 s: counts in full
    s = typeChar(s, 'า', 65000).state // a minute away: counts as 10 s
    expect(activeTime(s, 65000)).toBe(15000)
    // Paused 3 s after the last key, for 5 minutes: only the 3 s count.
    s = pauseClock(s, 68000)
    s = resumeClock(s, 368000)
    s = typeChar(s, 'า', 368000).state
    expect(activeTime(s, 368000)).toBe(18000)
  })
  it('after an idle pause, counts nothing from the last key press', () => {
    let s = newTypingState('กาา')
    s = typeChar(s, 'ก', 0).state
    s = typeChar(s, 'า', 1000).state
    s = pauseClock(s, 121000, { rewind: true })
    expect(typeChar(s, 'า', 121500).result).toBe('ignored')
    s = resumeClock(s, 200000)
    s = typeChar(s, 'า', 202000).state
    expect(activeTime(s, 202000)).toBe(3000)
  })
  it('on Expert, keeps a mistake until Backspace deletes it, and never deletes correct text', () => {
    let s = newTypingState('กา')
    s = typeChar(s, 'ก', 0, { mustFix: true }).state
    let r = typeChar(s, 'ด', 0, { mustFix: true })
    expect(r.result).toBe('wrong')
    expect(r.state.pending).toBe('ด')
    // Typing on is blocked, and doesn't count as another mistake.
    const blocked = typeChar(r.state, 'า', 0, { mustFix: true })
    expect(blocked.result).toBe('blocked')
    expect(blocked.state.errors).toBe(1)
    const fixed = deleteBack(r.state)
    expect(fixed.result).toBe('fixed')
    expect(fixed.state.pos).toBe(1)
    expect(deleteBack(fixed.state).result).toBe('ignored')
    r = typeChar(fixed.state, 'า', 0, { mustFix: true })
    expect(r.result).toBe('done')
    expect(accuracy(r.state)).toBe(0.5)
  })
  it('makes text for every lesson and cleans custom text', () => {
    for (const l of typingLessons) {
      const parts = lessonText(l, seeded(1))
      expect(parts[0]!.text.length).toBeGreaterThan(5)
      expect(parts[0]!.say).toBe(l.chars === null ? 'words' : 'keys')
    }
    expect(typeableText('  สวัสดี   ครับ abc ')).toBe('สวัสดี ครับ ')
  })
})

describe('debounce', () => {
  it('runs a waiting call at once on flush, and only once', async () => {
    const { debounce } = await import('~/utils/storage')
    const calls: number[] = []
    const d = debounce((n: number) => calls.push(n), 1000)
    d(1)
    d(2)
    d.flush()
    d.flush()
    expect(calls).toEqual([2])
  })
})

describe('fitGrid', () => {
  it('uses more columns on a wide screen and fewer on a tall one', async () => {
    const { fitGrid } = await import('~/utils/fitGrid')
    const wide = fitGrid(24, 1100, 600, 8)
    const tall = fitGrid(24, 340, 620, 8)
    expect(wide.cols).toBeGreaterThan(tall.cols)
    expect(tall.cols).toBe(4)
    // Every card fits inside the box.
    for (const [g, w, h] of [[wide, 1100, 600], [tall, 340, 620]] as const) {
      const rows = Math.ceil(24 / g.cols)
      expect(g.cols * g.cell + 8 * (g.cols - 1)).toBeLessThanOrEqual(w)
      expect(rows * g.cell + 8 * (rows - 1)).toBeLessThanOrEqual(h)
    }
  })
})

describe('fitGrid on a large screen', () => {
  it('lays a small board out wide rather than tall', async () => {
    const { fitGrid } = await import('~/utils/fitGrid')
    expect(fitGrid(12, 1080, 560, 8).cols).toBeGreaterThanOrEqual(4)
  })
})

describe('what Typing Dojo says', () => {
  const said = (plan: ReturnType<typeof typingPlan>) => plan.say.map(x => (x ? (x.kind === 'key' ? x.item : `"${x.text}"`) : '·'))

  it('says each key in key practice, lone letters and groups alike, spaces included', () => {
    // A space's name (เว้นวรรค) is in the plan; Typing Dojo decides when to say it (Guided help, or a pause).
    const plan = typingPlan([{ text: 'ฟ ฟหก ่า', say: 'keys' }])
    expect(said(plan)).toEqual(['fo_fan', 'key-space', 'fo_fan', 'ho_hip', 'ko_kai', 'key-space', 'key-mai-ek', 'sara_aa'])
  })

  it('says real words whole as each begins, after key practice', () => {
    const plan = typingPlan([{ text: 'ก ด', say: 'keys' }, { text: 'กา ดี', say: 'words' }])
    expect(plan.text).toBe('ก ด กา ดี')
    // The space between two stretches, and spaces between words, stay silent.
    expect(said(plan)).toEqual(['ko_kai', 'key-space', 'do_dek', '·', '"กา"', '·', '·', '"ดี"', '·'])
  })

  it('splits a sentence into words (given, or found by the browser) and offers it whole', () => {
    const given = typingPlan([{ text: 'ฉันกินข้าว', say: 'sentence', words: ['ฉัน', 'กิน', 'ข้าว'] }])
    expect(given.say.filter(Boolean).map(x => x!.kind === 'word' && x!.text)).toEqual(['ฉัน', 'กิน', 'ข้าว'])
    expect(given.sentences).toEqual([{ start: 0, end: 10, text: 'ฉันกินข้าว' }])
    const found = typingPlan([{ text: 'ฉันกินข้าว', say: 'sentence' }])
    expect(found.say.filter(Boolean).length).toBeGreaterThanOrEqual(2)
    expect(found.say[0]).toMatchObject({ kind: 'word' })
  })

  it('treats a plain string as key practice', () => {
    expect(typingPlan('กา').say).toEqual([{ kind: 'key', item: 'ko_kai' }, { kind: 'key', item: 'sara_aa' }])
  })
})
