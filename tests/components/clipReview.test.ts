import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ClipReviewList from '~/components/review/ClipReviewList.vue'
import { emptyReview } from '~/utils/clipReview'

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
      marks: { 'audition:Kore:fo_fa': { verdict: 'wrong', note: '' }, 'clip:fo_fa:abc': { verdict: 'ok', note: '' } },
      favourite: 'Kore',
      comments: { voices: 'nice', clips: 'all good' },
    }
    review.clear('voices', ['audition:Kore:fo_fa'])
    expect(review.state.value).toEqual({ marks: { 'clip:fo_fa:abc': { verdict: 'ok', note: '' } }, favourite: null, comments: { voices: '', clips: 'all good' } })
  })
})
