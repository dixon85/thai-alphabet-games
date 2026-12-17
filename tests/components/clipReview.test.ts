import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import ReviewSend from '~/components/review/ReviewSend.vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ClipReviewList from '~/components/review/ClipReviewList.vue'
import { emptyReview, mergeReviewed, parseReviewed, reviewStatus } from '~/utils/clipReview'

const clips = [
  { id: 'fo_fa', written: 'ฝ', name: 'fɔ̌ɔ fǎa', text: 'ฝอ ฝา', src: '/audio/fo_fa.mp3', hash: 'abc' },
  { id: 'ko_kai', written: 'ก', name: 'gɔɔ gài', text: 'กอ ไก่', src: '/audio/ko_kai.mp3', hash: 'def' },
]

describe('ClipReviewList', () => {
  it('marks clips, asks what is wrong, and counts what is checked', async () => {
    localStorage.clear()
    useClipReview().state.value = emptyReview()
    const w = await mountSuspended(ClipReviewList, { props: { listId: 'letter', title: 'Letters', clips } })
    expect(w.text()).toContain('0 of 2 checked')

    const [first, second] = w.findAll('.clip')
    await first!.find('.verdict--wrong').trigger('click')
    expect(first!.find('.verdict--wrong').attributes('aria-pressed')).toBe('true')
    const note = w.find('#letter-fo_fa-note')
    expect(w.find('label[for="letter-fo_fa-note"]').text()).toBe("What's wrong?")
    await note.setValue('says ฝอ twice')

    await second!.find('.verdict--ok').trigger('click')
    expect(w.text()).toContain('2 of 2 checked')
    expect(useClipReview().state.value.marks['clip:fo_fa:abc']).toEqual({ verdict: 'wrong', note: 'says ฝอ twice' })

    // Pressing the chosen verdict again clears it.
    await w.findAll('.clip')[1]!.find('.verdict--ok').trigger('click')
    expect(w.text()).toContain('1 of 2 checked')
  })

  it('can show only the clips still to check', async () => {
    useClipReview().state.value = emptyReview()
    const w = await mountSuspended(ClipReviewList, { props: { listId: 'letter', title: 'Letters', clips } })
    await w.find('.clip .verdict--ok').trigger('click')
    await w.find('.clips__filter input').setValue(true)
    expect(w.findAll('.clip')).toHaveLength(1)
    expect(w.find('.clip').text()).toContain('gɔɔ gài')
  })
})

describe('clearing one review page', () => {
  it('clears that page\'s marks and comment, and leaves the other page\'s', () => {
    const review = useClipReview()
    review.state.value = {
      ...emptyReview(),
      reviewer: 'Nok',
      marks: { 'audition:Kore:fo_fa': { verdict: 'wrong', note: '' }, 'clip:fo_fa:abc': { verdict: 'ok', note: '' } },
      favourite: 'Kore',
      comments: { voices: 'nice', clips: 'all good' },
    }
    review.clear('voices', ['audition:Kore:fo_fa'])
    expect(review.state.value).toEqual({ ...emptyReview(), reviewer: 'Nok', marks: { 'clip:fo_fa:abc': { verdict: 'ok', note: '' } }, favourite: null, comments: { voices: '', clips: 'all good' } })
  })
})

describe('sending a review (Stage 6.5.4)', () => {
  afterEach(() => vi.unstubAllGlobals())
  const keys = ['clip:fo_fa:abc', 'clip:ko_kai:def']

  it('asks for a name, then sends what is done so far, and says when it was sent', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 'a1b2c3d4-0000' }), { status: 201 }))
    vi.stubGlobal('fetch', fetch)
    const review = useClipReview()
    review.state.value = { ...emptyReview(), marks: { 'clip:fo_fa:abc': { verdict: 'wrong', note: ' too short ' } } }
    const w = await mountSuspended(ReviewSend, { props: { page: 'clips', notes: 'notes', keys, step: 2 } })
    const send = w.find('.btn--primary')
    expect(send.text()).toBe('Send what I\'ve done so far')
    await send.trigger('click')
    expect(fetch).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').text()).toContain('Write your name first')
    await w.find('input[autocomplete="name"]').setValue('Nok')
    await send.trigger('click')
    await flushPromises()
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body)
    expect(body).toMatchObject({ kind: 'clips', reviewer: 'Nok', partial: true, total: 2, marks: [{ key: 'clip:fo_fa:abc', verdict: 'wrong', note: 'too short' }] })
    expect(w.find('.review-send__status').text()).toContain('reference a1b2c3d4')
  })

  it('reads Send my marks once every clip is marked, and offers copy or email when sending fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })))
    const review = useClipReview()
    review.state.value = { ...emptyReview(), reviewer: 'Nok', marks: { 'clip:fo_fa:abc': { verdict: 'ok', note: '' }, 'clip:ko_kai:def': { verdict: 'ok', note: '' } } }
    const w = await mountSuspended(ReviewSend, { props: { page: 'clips', notes: 'my notes', keys, step: 2 } })
    expect(w.find('.btn--primary').text()).toBe('Send my marks')
    await w.find('.btn--primary').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('couldn\'t be sent')
    expect(decodeURIComponent(w.find('a[href^="mailto:"]').attributes('href')!)).toContain('my notes')
  })
})

describe('earlier reviews (content/reviewed.json)', () => {
  it('approves a clip marked OK until it changes, and keeps one marked wrong, newest verdict winning', () => {
    let reviewed = parseReviewed({ marks: { 'clip:x:1': { verdict: 'ok', at: '2026-12-01T00:00:00Z' }, bad: { verdict: 'maybe' } } })
    expect(Object.keys(reviewed.marks)).toEqual(['clip:x:1'])
    reviewed = mergeReviewed(reviewed, [{ key: 'clip:y:1', verdict: 'wrong', note: 'flat' }], '2026-12-02T00:00:00Z')
    expect(reviewStatus('clip:x:1', reviewed)).toBe('approved')
    expect(reviewStatus('clip:x:2', reviewed)).toBe('new')
    expect(reviewStatus('clip:y:1', reviewed)).toBe('disputed')
    // An older send doesn't overwrite a newer verdict; a newer one does.
    expect(reviewStatus('clip:y:1', mergeReviewed(reviewed, [{ key: 'clip:y:1', verdict: 'ok', note: '' }], '2026-11-30T00:00:00Z'))).toBe('disputed')
    expect(reviewStatus('clip:y:1', mergeReviewed(reviewed, [{ key: 'clip:y:1', verdict: 'ok', note: '' }], '2026-12-03T00:00:00Z'))).toBe('approved')
  })
})
