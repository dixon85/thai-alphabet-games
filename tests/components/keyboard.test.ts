import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import KeyboardKedmanee from '~/components/common/KeyboardKedmanee.vue'

describe('KeyboardKedmanee (interactive)', () => {
  it('emits the Thai character for a tapped key', async () => {
    const w = await mountSuspended(KeyboardKedmanee)
    await w.find('.kb__full button[aria-label="ก, key D"]').trigger('click')
    expect(w.emitted('press')).toEqual([['ก']])
  })

  it('types the shifted character once, then releases Shift', async () => {
    const w = await mountSuspended(KeyboardKedmanee)
    const shift = w.findAll('.kb__full button[aria-pressed]')[0]!
    await shift.trigger('click')
    expect(shift.attributes('aria-pressed')).toBe('true')
    await w.find('.kb__full button[aria-label="ฮ, Shift and V"]').trigger('click')
    await w.find('.kb__full button[aria-label="อ, key V"]').trigger('click')
    expect(w.emitted('press')).toEqual([['ฮ'], ['อ']])
  })

  it('marks the next key, and Shift when it is needed', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { next: 'ซ' } })
    const next = w.findAll('.kb__full .is-next')
    // the ; key plus both Shift keys
    expect(next).toHaveLength(3)
    expect(next.some(k => k.attributes('aria-label') === 'ว, key ;')).toBe(true)
  })

  it('has a space bar', async () => {
    const w = await mountSuspended(KeyboardKedmanee)
    const space = w.findAll('.kb__full button').find(b => b.text() === 'Space')!
    await space.trigger('click')
    expect(w.emitted('press')).toEqual([[' ']])
  })

  it('offers a two-step picker: choose a row, then a key', async () => {
    const w = await mountSuspended(KeyboardKedmanee)
    const rows = w.findAll('.picker__row')
    expect(rows.map(r => r.text())).toEqual([
      expect.stringContaining('Number row'),
      expect.stringContaining('Top row'),
      expect.stringContaining('Home row'),
      expect.stringContaining('Bottom row'),
      'Space',
    ])
    await rows[2]!.trigger('click')
    await w.find('.picker__grid button[aria-label="ก, key D"]').trigger('click')
    expect(w.emitted('press')).toEqual([['ก']])
  })
})

describe('KeyboardKedmanee (display)', () => {
  it('is one image described in words, with no buttons', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { interactive: false, next: 'ก' } })
    const kb = w.find('.kb--display')
    expect(kb.attributes('role')).toBe('img')
    expect(kb.attributes('aria-label')).toContain('ก, key D')
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.findAll('.is-next')).toHaveLength(1)
  })
})

describe('KeyboardKedmanee finger guide', () => {
  it('lights only the Shift under the other hand\'s little finger, in its finger colour', async () => {
    // ฎ is Shift + E: left middle finger, so the right Shift.
    const w = await mountSuspended(KeyboardKedmanee, { props: { next: 'ฎ', fingers: true } })
    const shifts = w.findAll('.kb__full button[aria-label="Shift"]')
    expect(shifts[0]!.classes()).not.toContain('is-next')
    expect(shifts[1]!.classes()).toEqual(expect.arrayContaining(['is-next', 'finger--pinky']))
    expect(w.find('.kb__full .is-next.finger--middle').exists()).toBe(true)
  })

  it('lights both Shifts without the finger guide', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { next: 'ฎ' } })
    expect(w.findAll('.kb__full button[aria-label="Shift"].is-next')).toHaveLength(2)
  })

  it('draws the real keyboard\'s edge keys as pictures only, unless Backspace is needed', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { backspace: true } })
    expect(w.findAll('.key--edge[aria-hidden="true"]').map(e => e.text())).toEqual(['Tab', 'Caps', 'Enter'])
    expect(w.find('button.key--edge-live[aria-label="Backspace"]').exists()).toBe(true)
  })
})

describe('KeyboardKedmanee home row (Keyboard basics)', () => {
  it('has the bumps on F and J only, as on a physical keyboard', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { interactive: false } })
    const bumped = w.findAll('.kb__row .key').filter(k => k.find('.key__bump').exists())
    expect(bumped.map(k => k.find('.key__main').text())).toEqual(['ด', '◌่'])
  })

  it('marks both bump keys and names them in its description', async () => {
    const w = await mountSuspended(KeyboardKedmanee, { props: { interactive: false, fingers: true, marks: ['ด', '่'] } })
    expect(w.findAll('.is-next').map(k => k.find('.key__main').text())).toEqual(['ด', '◌่'])
    expect(w.find('.kb').attributes('aria-label')).toBe('Thai Kedmanee keyboard: ด, key F and ◌่, key J')
  })

  it('fills the eight resting keys without the next key\'s outline', async () => {
    const w = await mountSuspended(KeyboardKedmanee, {
      props: { interactive: false, fingers: true, rest: ['ฟ', 'ห', 'ก', 'ด', '่', 'า', 'ส', 'ว'] },
    })
    expect(w.findAll('.is-rest').map(k => k.find('.key__main').text())).toEqual(['ฟ', 'ห', 'ก', 'ด', '◌่', 'า', 'ส', 'ว'])
    expect(w.findAll('.is-next')).toHaveLength(0)
  })
})
