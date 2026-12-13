import { describe, expect, it } from 'vitest'
import { isGradedUnit, itemsTaughtThrough, lessonsOf, unitById, units } from '#content/curriculum'
import { letterById } from '#content/letters'
import { readNowWords } from '#content/readNow'
import { slideExamples, slideQuestions } from '#content/slides'
import { vowelById } from '#content/vowels'
import content from '../../i18n/locales/en/content.json'
import ui from '../../i18n/locales/en/ui.json'
import { soundFamilies, soundFamily } from '~/utils/families'

// Stage 6.4: every word the learner is asked to read uses only what has been taught by then.

const MARKS: Record<number, string> = { 2: '่้', 3: '่้๊๋' }

/** Every character a learner can read after a unit: its letters, its vowels' marks, the tone marks so far. */
function readable(unitId: string): Set<string> {
  const { letters, vowels } = itemsTaughtThrough(unitId)
  const out = new Set<string>()
  letters.forEach(id => out.add(letterById.get(id)!.char))
  for (const id of vowels) for (const c of vowelById.get(id)!.form.replace(/อ/u, '')) out.add(c)
  for (const c of MARKS[unitById.get(unitId)!.toneRules] ?? '') out.add(c)
  return out
}
const unread = (thai: string, chars: Set<string>) => [...thai].filter(c => !chars.has(c))

describe('words you can read now', () => {
  it('come only at the end of sets, 4 to 11 each', () => {
    for (const [unitId, words] of Object.entries(readNowWords)) {
      expect(isGradedUnit(unitById.get(unitId)!), unitId).toBe(true)
      expect(words.length, unitId).toBeGreaterThanOrEqual(4)
      expect(words.length, unitId).toBeLessThanOrEqual(11)
    }
  })

  it('use only letters, vowels and tone marks taught by the end of their set', () => {
    for (const [unitId, words] of Object.entries(readNowWords)) {
      const chars = readable(unitId)
      for (const w of words) expect(unread(w.thai, chars), `${unitId} ${w.thai}`).toEqual([])
    }
  })

  it('before Concept 1, end only in a vowel or a letter that ends as it starts', () => {
    const before = units.slice(0, units.findIndex(u => u.id === 'concept-1')).map(u => u.id)
    for (const unitId of before) {
      for (const w of readNowWords[unitId] ?? []) {
        const chars = [...w.thai]
        const last = chars.at(-1)!
        // อ after ◌ื is the vowel อือ's own (ถือ), not a final consonant.
        if (last === 'อ' && chars.at(-2) === 'ื') continue
        const letter = [...letterById.values()].find(l => l.char === last)
        if (letter) expect(letter.initial === letter.final, `${unitId} ${w.thai}`).toBe(true)
      }
    }
  })

  it('appear once each, with a meaning', () => {
    const all = Object.values(readNowWords).flat()
    expect(new Set(all.map(w => w.thai)).size).toBe(all.length)
    for (const w of all) expect((content.content.readNow as Record<string, string>)[w.id], w.id).toBeTruthy()
  })
})

describe('concept lesson examples and questions', () => {
  it('use only what is taught by the end of the concept unit', () => {
    for (const unit of units.filter(u => u.kind === 'concept')) {
      const chars = readable(unit.id)
      for (const lesson of lessonsOf(unit)) {
        const key = `concept/${lesson.item}`
        const words = [...(slideExamples[key] ?? []).flat(), ...Object.values(slideQuestions[key] ?? {}).flat().filter(q => q.roman)]
        for (const w of words) expect(unread(w.thai, chars), `${key} ${w.thai}`).toEqual([])
      }
    }
  })

  it('have their answer among the options, and one note per example and hint per question', () => {
    const slides = ui.lessonSlides.concept as Record<string, { notes?: string[], hints?: string[] }[]>
    for (const [key, bySlide] of Object.entries(slideQuestions)) {
      for (const [i, questions] of Object.entries(bySlide)) {
        for (const q of questions) expect(q.options, `${key} ${q.thai}`).toContain(q.answer)
        const hints = slides[key.split('/')[1]!]![Number(i)]!.hints
        if (hints) expect(hints.length, key).toBe(questions.length)
      }
    }
    for (const [key, bySlide] of Object.entries(slideExamples)) {
      if (!key.startsWith('concept/')) continue
      const text = slides[key.split('/')[1]!]!
      expect(text.length, key).toBe(bySlide.length)
      bySlide.forEach((examples, i) => {
        if (examples.length) expect(text[i]!.notes?.length ?? 0, `${key} slide ${i + 1}`).toBe(examples.length)
      })
    }
  })
})

describe('sound-alike families', () => {
  it('group the letters in use by start sound, in path order', () => {
    expect(soundFamilies()).toMatchObject({
      k: ['ข', 'ค', 'ฆ'],
      s: ['ซ', 'ศ', 'ษ', 'ส'],
      t: ['ถ', 'ท', 'ธ', 'ฐ', 'ฑ', 'ฒ'],
      h: ['ห', 'ฮ'],
    })
  })

  it('say nothing for the first of a family, a lone letter or one no longer used', () => {
    expect(soundFamily('kho_khai')).toBeNull()
    expect(soundFamily('ko_kai')).toBeNull()
    expect(soundFamily('o_ang')).toBeNull()
    expect(soundFamily('kho_khuat')).toBeNull()
  })

  it('name the letters before, and the place in the family', () => {
    expect(soundFamily('kho_khwai')).toMatchObject({ sound: 'k', place: 2 })
    const rakhang = soundFamily('kho_rakhang')!
    expect(rakhang.place).toBe(3)
    expect(rakhang.earlier.map(l => l.char)).toEqual(['ข', 'ค'])
    expect(soundFamily('so_suea')!.place).toBe(4)
  })
})
