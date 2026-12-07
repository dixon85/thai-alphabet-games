import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import LetterCard from '~/components/common/LetterCard.vue'
import VowelCard from '~/components/common/VowelCard.vue'
import ClassBadge from '~/components/common/ClassBadge.vue'
import PictureWord from '~/components/common/PictureWord.vue'

describe('LetterCard', () => {
  it('shows the name, meaning, class, sounds and key of ก', async () => {
    const w = await mountSuspended(LetterCard, { props: { letter: letterById.get('ko_kai')! } })
    const text = w.text()
    expect(text).toContain('gɔɔ gài')
    expect(text).toContain('chicken')
    expect(text).toContain('Mid class')
    expect(w.find('kbd').text()).toBe('D')
    expect(w.find('[role="img"][aria-label="chicken"]').exists()).toBe(true)
    expect(w.find('h2').exists()).toBe(true)
  })

  it('explains letters that are never a final sound, and silent อ', async () => {
    const ho = await mountSuspended(LetterCard, { props: { letter: letterById.get('ho_hip')! } })
    // A short answer on the card, with the full sentence one tap away.
    const none = ho.findAll('.letter-card__more').find(b => b.text().includes('None'))!
    expect(ho.find('.letter-card__status').attributes('hidden')).toBeDefined()
    await none.trigger('click')
    expect(ho.find('.letter-card__status').text()).toBe('Never ends a syllable.')
    const o = await mountSuspended(LetterCard, { props: { letter: letterById.get('o_ang')! } })
    expect(o.text()).toContain('Silent')
  })

  it('flags obsolete letters', async () => {
    const w = await mountSuspended(LetterCard, { props: { letter: letterById.get('kho_khuat')! } })
    expect(w.text()).toContain('Obsolete')
  })

  it('uses the heading level it is given', async () => {
    const w = await mountSuspended(LetterCard, { props: { letter: letterById.get('ko_kai')!, headingTag: 'h1' } })
    expect(w.find('h1').exists()).toBe(true)
  })
})

describe('VowelCard', () => {
  it('shows sound, length, position, partner and example words', async () => {
    const w = await mountSuspended(VowelCard, { props: { vowel: vowelById.get('sara_aa')! } })
    const text = w.text()
    expect(text).toContain('aa')
    expect(text).toContain('Long')
    expect(text).toContain('After')
    expect(text).toContain('อะ')
    expect(text).toContain('ตา')
    expect(text).toContain('eye')
  })

  it('says when a vowel has no everyday examples', async () => {
    const w = await mountSuspended(VowelCard, { props: { vowel: vowelById.get('sara_uea')! } })
    expect(w.text()).toContain('rare in everyday words')
  })
})

describe('ClassBadge and PictureWord', () => {
  it('names the class in words, not just colour', async () => {
    const w = await mountSuspended(ClassBadge, { props: { cls: 'high' } })
    expect(w.text()).toContain('High class')
    expect(w.text()).toContain('▲')
  })

  it('gives the picture an accessible name', async () => {
    const w = await mountSuspended(PictureWord, { props: { image: '🐔', alt: 'chicken' } })
    expect(w.attributes('role')).toBe('img')
    expect(w.attributes('aria-label')).toBe('chicken')
  })
})
