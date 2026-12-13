import { describe, expect, it } from 'vitest'
import { letters, sameSoundIds, letterById } from '#content/letters'
import { vowels, vowelById } from '#content/vowels'
import { units, unitById, itemsTaughtThrough, conceptIds, lessonsOf, allLessons, itemsBefore, toneRulesBefore } from '#content/curriculum'
import { words } from '#content/words'
import content from '../../i18n/locales/en/content.json'
import ui from '../../i18n/locales/en/ui.json'
import { slideExamples } from '#content/slides'

describe('letters', () => {
  it('has all 44 consonants, once each, in ก–ฮ order', () => {
    expect(letters).toHaveLength(44)
    expect(new Set(letters.map(l => l.char)).size).toBe(44)
    const codes = letters.map(l => l.char.codePointAt(0)!)
    expect(codes).toEqual([...codes].sort((a, b) => a - b))
  })
  it('has 9 mid, 11 high and 24 low class letters', () => {
    const count = (c: string) => letters.filter(l => l.class === c).length
    expect([count('mid'), count('high'), count('low')]).toEqual([9, 11, 24])
  })
  it('marks only ฃ and ฅ as obsolete', () => {
    expect(letters.filter(l => l.obsolete).map(l => l.char)).toEqual(['ฃ', 'ฅ'])
  })
  it('knows which letters sound the same', () => {
    expect(sameSoundIds(letterById.get('kho_khwai')!).sort()).toEqual(['kho_khon', 'kho_rakhang'])
    expect(sameSoundIds(letterById.get('ko_kai')!)).toEqual([])
  })
})

describe('vowels', () => {
  it('has unique ids and consistent short/long pairs', () => {
    expect(new Set(vowels.map(v => v.id)).size).toBe(vowels.length)
    for (const v of vowels) {
      if (!v.pairId) continue
      const partner = vowelById.get(v.pairId)
      expect(partner, v.id).toBeDefined()
      expect(partner!.pairId).toBe(v.id)
      expect(partner!.length).not.toBe(v.length)
    }
  })
})

describe('curriculum', () => {
  it('teaches every letter exactly once', () => {
    const taught = units.flatMap(u => u.letters)
    expect(taught.sort()).toEqual(letters.map(l => l.id).sort())
  })
  it('teaches every vowel exactly once', () => {
    const taught = units.flatMap(u => u.vowels)
    expect(taught.sort()).toEqual(vowels.map(v => v.id).sort())
  })
  it('keeps sets to 4–5 consonants and 2 vowels, with rare letters only in sets 8–9', () => {
    for (const u of units.filter(u => u.kind === 'set')) {
      expect(u.letters.length, u.id).toBeGreaterThanOrEqual(4)
      expect(u.letters.length, u.id).toBeLessThanOrEqual(5)
      expect(u.vowels.length, u.id).toBe(2)
      const hasRare = u.letters.some(id => letterById.get(id)!.rare)
      expect(hasRare, u.id).toBe(u.rare)
    }
  })
  it('numbers units in path order and unlocks tone rules progressively', () => {
    expect(units.map(u => u.number)).toEqual(units.map((_, i) => i))
    const levels = units.map(u => u.toneRules)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
    expect(unitById.get('concept-1')!.toneRules).toBe(1)
  })
  it('orders a set\'s lessons: first letter, long vowel, other letters, short vowel', () => {
    expect(lessonsOf(unitById.get('set-1')!).map(l => l.item)).toEqual(['ko_kai', 'sara_aa', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'cho_chan', 'sara_a'])
    expect(allLessons.slice(0, 2).map(l => l.id)).toEqual(['intro/how-thai-works', 'keyboard/home-position'])
    expect(new Set(allLessons.map(l => l.id)).size).toBe(allLessons.length)
  })
  it('knows what was taught before a lesson, and the tone rules so far', () => {
    expect(itemsBefore('set-1/kho_khai')).toEqual({ letters: ['ko_kai'], vowels: ['sara_aa'] })
    expect(toneRulesBefore('set-6')).toBe(1)
    expect(toneRulesBefore('set-1')).toBe(0)
  })
  it('lists items taught so far', () => {
    expect(itemsTaughtThrough('set-1').letters).toEqual(unitById.get('set-1')!.letters)
    expect(itemsTaughtThrough('set-2').letters).toHaveLength(10)
  })
})

describe('English content strings', () => {
  it('has a meaning for every letter, vowel example, word and concept', () => {
    for (const l of letters) expect(content.content.letter[l.id as keyof typeof content.content.letter]?.meaning, l.id).toBeTruthy()
    for (const v of vowels) {
      for (const ex of v.examples) {
        expect(content.content.vowelExample[ex.id as keyof typeof content.content.vowelExample], ex.id).toBeTruthy()
      }
    }
    for (const w of words) expect(content.content.word[w.id as keyof typeof content.content.word], w.id).toBeTruthy()
    for (const c of conceptIds) expect(content.content.concept[c]?.title, c).toBeTruthy()
  })
})

describe('message syntax', () => {
  // vue-i18n reads | as a plural separator, so a message containing one shows only the part before it
  // (a unit page's title lost its ending this way). Write · or a dash instead.
  it('has no | in any English message', () => {
    const withPipe: string[] = []
    const walk = (value: unknown, path: string) => {
      if (typeof value === 'string') {
        if (value.includes('|')) withPipe.push(path)
      }
      else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key)
      }
    }
    walk(ui, '')
    walk(content, '')
    expect(withPipe).toEqual([])
  })

  // A Thai vowel sign or tone mark with no consonant before it joins whatever comes first, a space included,
  // so “and ่” shows as “and่”. Written alone it sits on the dotted circle ◌, as on the keys.
  it('never leaves a Thai mark without a consonant or ◌ to sit on', () => {
    const loose: string[] = []
    const walk = (value: unknown, path: string) => {
      if (typeof value === 'string') {
        if (/(?:^|[^\u0E01-\u0E4E\u25CC])[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/u.test(value)) loose.push(path)
      }
      else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key)
      }
    }
    walk(ui, '')
    walk(content, '')
    expect(loose).toEqual([])
  })
})

describe('class chants', () => {
  it('have a word for every mid and high letter, through a same-sound letter where needed', async () => {
    const { chantWordFor } = await import('#content/chants')
    const { letters } = await import('#content/letters')
    for (const l of letters.filter(l => l.class !== 'low')) {
      expect(chantWordFor(l.char, l.class), l.char).not.toBeNull()
    }
    expect(chantWordFor('ฐ', 'high')?.soundsLike).toBe('ถ')
    expect(chantWordFor('ฎ', 'mid')?.soundsLike).toBeUndefined()
  })
})

describe('lesson slide examples', () => {
  it('line up with the slides and their notes in i18n', () => {
    const text = (ui as { lessonSlides: Record<string, Record<string, { notes?: string[] }[]>> }).lessonSlides
    for (const [key, perSlide] of Object.entries(slideExamples)) {
      const [kind, item] = key.split('/') as [string, string]
      const slides = text[kind]?.[item]
      expect(slides, key).toBeDefined()
      expect(perSlide.length, `${key}: one list per slide`).toBe(slides!.length)
      slides!.forEach((s, i) => expect((s.notes ?? []).length, `${key} slide ${i}: a note per example at most`).toBeLessThanOrEqual(perSlide[i]!.length))
    }
  })
})
