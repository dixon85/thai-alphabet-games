import { describe, expect, it } from 'vitest'
import { recordableItems, spokenItemInfo, spokenText } from '#content/audio'
import { typingPlan } from '~/utils/typing'
import { keySound, NAME_MS, soundItem } from '~/utils/typingSound'

describe('what Typing Dojo says for a key', () => {
  it('has a sound-only form for consonants, not for vowels or marks', () => {
    expect(soundItem('ko_kai')).toBe('sound-ko_kai')
    expect(soundItem('sara_aa')).toBe('sara_aa')
    expect(soundItem('key-mai-ek')).toBe('key-mai-ek')
    expect(spokenText('sound-ko_kai')).toBe('กอ')
    expect(spokenText('sound-kho_khai', 'recording')).toBe('ขอ')
    expect(spokenItemInfo('sound-kho_khai')).toMatchObject({ kind: 'sound', written: 'ข', text: 'ขอ' })
    expect(recordableItems().filter(id => id.startsWith('sound-'))).toHaveLength(44)
  })

  it('Auto: the full name when there is time, the sound only when typing faster than it can be said', () => {
    expect(keySound('ko_kai', 'auto', null)).toBe('ko_kai')
    expect(keySound('ko_kai', 'auto', NAME_MS + 200)).toBe('ko_kai')
    expect(keySound('ko_kai', 'auto', NAME_MS - 200)).toBe('sound-ko_kai')
  })

  it('keeps the full name for a lesson\'s own letters in Auto', () => {
    expect(keySound('ko_kai', 'auto', 100, true)).toBe('ko_kai')
  })

  it('follows a fixed choice: always the name, always the sound, or nothing', () => {
    expect(keySound('ko_kai', 'name', 100)).toBe('ko_kai')
    expect(keySound('ko_kai', 'sound', 5000)).toBe('sound-ko_kai')
    expect(keySound('ko_kai', 'off', 5000)).toBeNull()
    expect(keySound('sara_aa', 'sound', 100)).toBe('sara_aa')
  })
})

describe('typing plan stages', () => {
  it('carries each stretch\'s help and when to say its keys', () => {
    const plan = typingPlan([
      { text: 'ก ด', say: 'keys', help: 'easy' },
      { text: 'ก ส', say: 'keys', help: 'hard', sayAfter: true },
    ])
    expect(plan.text).toBe('ก ด ก ส')
    expect(plan.help).toEqual(['easy', 'easy', 'easy', 'easy', 'hard', 'hard', 'hard'])
    expect(plan.sayAfter).toEqual([false, false, false, false, true, true, true])
  })

  it('leaves help to the chosen difficulty when a stretch sets none', () => {
    expect(typingPlan('กด').help).toEqual([null, null])
  })
})
