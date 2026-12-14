import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import FeedbackDialog from '~/components/layout/FeedbackDialog.vue'
import GameBar from '~/components/common/GameBar.vue'

// Stage 6.5: Report a problem, on trial builds (tests run as one).

afterEach(() => {
  vi.unstubAllGlobals()
  useFeedbackOpen().value = null
})

async function openForm(where?: string) {
  useFeedbackOpen().value = { where }
  const w = await mountSuspended(FeedbackDialog)
  return w
}

describe('Report a problem form', () => {
  it('sends the report with its details, and gives a reference', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 'abcdef12-3456' }), { status: 201 }))
    vi.stubGlobal('fetch', fetch)
    const w = await openForm('Set 1 · ข 3/7')
    expect(w.text()).toContain('page')
    expect(w.text()).toContain('Set 1 · ข 3/7')
    await w.find('input[value="content"]').setValue(true)
    expect(w.find('label[for]').text()).toBe('What\'s wrong, and what should it say?')
    await w.find('textarea').setValue('The tone is wrong')
    await w.find('form').trigger('submit')
    await flushPromises()
    const body = (fetch.mock.calls[0] as unknown as [string, { body: FormData }])[1].body
    expect(body.get('type')).toBe('content')
    expect(body.get('message')).toBe('The tone is wrong')
    expect(JSON.parse(body.get('context') as string)).toMatchObject({ where: 'Set 1 · ข 3/7', theme: 'system' })
    expect(w.find('[role="status"]').text()).toBe('Thank you: your report was sent. Its reference is abcdef12.')
  })

  it('asks for a message before sending anything', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const w = await openForm()
    await w.find('form').trigger('submit')
    expect(fetch).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').text()).toBe('Write a few words about the problem first.')
  })

  it('offers to copy or email the report when it can\'t be sent', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"unavailable"}', { status: 503 })))
    const w = await openForm()
    await w.find('textarea').setValue('Letter Rain froze')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('couldn\'t be sent')
    const mail = w.find('a[href^="mailto:"]').attributes('href')!
    expect(decodeURIComponent(mail)).toContain('Letter Rain froze')
    expect(w.find('button[type="submit"]').text()).toBe('Try again')
  })
})

describe('Report a problem in a bar', () => {
  it('names the step it came from, and leaves a full bar alone', async () => {
    const w = await mountSuspended(GameBar, { props: { title: 'Set 1 · ข', progress: { short: '3/7' } } })
    await w.find('button[aria-label="Report a problem"]').trigger('click')
    expect(useFeedbackOpen().value).toEqual({ where: 'Set 1 · ข 3/7' })
    const full = await mountSuspended(GameBar, { props: { title: 'Letter Rain', busy: true } })
    expect(full.find('button[aria-label="Report a problem"]').exists()).toBe(false)
  })
})
