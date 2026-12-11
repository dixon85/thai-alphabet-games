import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import SupportLink from '~/components/info/SupportLink.vue'

vi.mock('#content/owner', async (original) => {
  const real = (await original()) as { owner: Record<string, unknown> }
  return { owner: { ...real.owner, koFi: 'https://ko-fi.com/example' } }
})

describe('Support this app', () => {
  it('is a modest outlined button with a heart in the footer and Settings', async () => {
    const w = await mountSuspended(SupportLink, { props: { variant: 'button' } })
    const a = w.get('a')
    expect(a.attributes('href')).toBe('https://ko-fi.com/example')
    expect(a.classes()).toEqual(expect.arrayContaining(['btn', 'btn--small']))
    expect(a.classes()).not.toContain('btn--primary')
    expect(a.text()).toBe('♥ Support this app')
    expect(a.get('span').attributes('aria-hidden')).toBe('true') // read as "Support this app"
  })

  it('is a plain link on About', async () => {
    const w = await mountSuspended(SupportLink)
    expect(w.get('a').text()).toBe('Support this app on Ko-fi')
    expect(w.get('a').classes()).not.toContain('btn')
  })
})
