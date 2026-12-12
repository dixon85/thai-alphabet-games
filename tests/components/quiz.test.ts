import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import QuizOptions from '~/components/common/QuizOptions.vue'
import ClassButtons from '~/components/common/ClassButtons.vue'
import FeedbackLine from '~/components/common/FeedbackLine.vue'
import ProgressBar from '~/components/common/ProgressBar.vue'
import ChipGroup from '~/components/common/ChipGroup.vue'

const options = [
  { id: 'a', label: 'gɔɔ gài', sub: 'chicken' },
  { id: 'b', label: 'kɔ̌ɔ kài', sub: 'egg' },
  { id: 'c', thai: 'ค' },
]

describe('QuizOptions', () => {
  it('emits the chosen option on click', async () => {
    const w = await mountSuspended(QuizOptions, { props: { options, label: 'Answers' } })
    await w.findAll('button')[1]!.trigger('click')
    expect(w.emitted('choose')).toEqual([['b']])
  })

  it('answers with number keys', async () => {
    const w = await mountSuspended(QuizOptions, { props: { options, label: 'Answers' }, attachTo: document.body })
    // By key position (Stage 6.3), so it works with the Thai layout on, where the 3 key types -.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '-', code: 'Digit3' }))
    expect(w.emitted('choose')).toEqual([['c']])
    w.unmount()
  })

  it('marks the right and chosen answers with icons and hidden text, then ignores further clicks', async () => {
    const w = await mountSuspended(QuizOptions, { props: { options, label: 'Answers', chosen: 'b', correct: 'a' } })
    const [right, wrong] = w.findAll('button')
    expect(right!.classes()).toContain('option--right')
    expect(right!.text()).toContain('right answer')
    expect(wrong!.classes()).toContain('option--wrong')
    expect(wrong!.text()).toContain('your answer')
    expect(wrong!.attributes('aria-disabled')).toBe('true')
    await wrong!.trigger('click')
    expect(w.emitted('choose')).toBeUndefined()
  })

  it('marks Thai text with lang="th"', async () => {
    const w = await mountSuspended(QuizOptions, { props: { options, label: 'Answers' } })
    expect(w.find('[lang="th"]').text()).toBe('ค')
  })
})

describe('ClassButtons', () => {
  it('shows the class name and shape and emits the class', async () => {
    const w = await mountSuspended(ClassButtons, { props: { label: 'Class' } })
    const buttons = w.findAll('button')
    expect(buttons.map(b => b.text())).toEqual([
      expect.stringContaining('Mid class'),
      expect.stringContaining('High class'),
      expect.stringContaining('Low class'),
    ])
    expect(buttons[1]!.text()).toContain('▲')
    await buttons[2]!.trigger('click')
    expect(w.emitted('choose')).toEqual([['low']])
  })
})

describe('FeedbackLine', () => {
  it('is a polite live region that says correct or not quite in words', async () => {
    const w = await mountSuspended(FeedbackLine, { props: { state: 'wrong' }, slots: { default: () => 'ข is high class.' } })
    expect(w.attributes('role')).toBe('status')
    expect(w.attributes('aria-live')).toBe('polite')
    expect(w.text()).toContain('Not quite.')
    expect(w.text()).toContain('ข is high class.')
  })

  it('keeps a space between the verdict and the explanation', async () => {
    const w = await mountSuspended(FeedbackLine, { props: { state: 'wrong' }, slots: { default: () => 'High class + live = rising tone.' } })
    expect(w.text()).toContain('Not quite. High class')
  })

  it('is empty before an answer', async () => {
    const w = await mountSuspended(FeedbackLine, { props: { state: null } })
    expect(w.text()).toBe('')
  })
})

describe('ProgressBar', () => {
  it('labels the progress element', async () => {
    const w = await mountSuspended(ProgressBar, { props: { current: 3, total: 10 } })
    expect(w.find('label').text()).toBe('Question 3 of 10')
    const p = w.find('progress')
    expect(p.attributes('value')).toBe('3')
    expect(p.attributes('max')).toBe('10')
    expect(w.find('label').attributes('for')).toBe(p.attributes('id'))
  })
})

describe('ChipGroup', () => {
  it('works as a single-choice toggle group', async () => {
    const w = await mountSuspended(ChipGroup, {
      props: {
        'label': 'Filter',
        'options': [{ value: 'all', label: 'All' }, { value: 'mid', label: 'Mid' }],
        'modelValue': 'all',
        'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }),
      },
    })
    expect(w.attributes('role')).toBe('group')
    const [all, mid] = w.findAll('button')
    expect(all!.attributes('aria-pressed')).toBe('true')
    await mid!.trigger('click')
    expect(w.props('modelValue')).toBe('mid')
  })
})
