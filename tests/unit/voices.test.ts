import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { recordableItems, spokenItemInfo, spokenText } from '#content/audio'
import { recordedClips } from '#content/recordedClips'
import { recordedItems } from '#content/recordedItems'
import { allClips, phraseClips } from '#content/clips'
import { phraseId } from '#content/phrases'
import { letters } from '#content/letters'
import { vowels } from '#content/vowels'
import type { AuditionManifest } from '#shared/types/voices'
import {
  AUDITION_IDS, auditionVoices, clipHash, fullVoiceName, nextRecorded, planGeneration, shortVoiceName, TRIM_VERSION, unknownIds,
} from '../../scripts/voices/plan'
import { leadingSilence, trimmedMp3 } from '../../scripts/voices/audio'
import { clipKey, emptyReview, parseReview, reviewNotes, type NotesLabels } from '~/utils/clipReview'

const root = new URL('../../', import.meta.url)
const VOICE = 'th-TH-Chirp3-HD-Kore'

describe('spoken items', () => {
  it('lists every letter, vowel and key name once, each with text to read', () => {
    const ids = recordableItems()
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(expect.arrayContaining([...letters.map(l => l.id), ...vowels.map(v => v.id), 'key-mai-ek', 'key-digit-9']))
    for (const id of ids) expect(spokenText(id, 'recording'), id).toBeTruthy()
  })

  it('describes items for the review page, with marks on a dotted circle', () => {
    expect(spokenItemInfo('ko_kai')).toMatchObject({ kind: 'letter', written: 'ก', text: 'กอ ไก่' })
    expect(spokenItemInfo('sara_aa')).toMatchObject({ kind: 'vowel', written: 'อา', text: 'สระอา' })
    expect(spokenItemInfo('key-mai-ek')).toMatchObject({ kind: 'key', written: '◌่', text: 'ไม้เอก' })
    expect(spokenItemInfo('key-baht')?.written).toBe('฿')
    expect(spokenItemInfo('nothing')).toBeUndefined()
  })

  it('auditions only real spoken items', () => {
    expect(unknownIds(AUDITION_IDS, recordableItems().map(id => ({ id, text: '' })))).toEqual([])
  })
})

// These keep content/recorded.json, public/audio and the app's spoken text in step: if one fails after a text
// change (a respelling, say), run `pnpm voices generate` to remake the clips it names.
describe('phrases', () => {
  it('has one clip per distinct text, with ids that never collide', () => {
    const phrases = phraseClips()
    expect(new Set(phrases.map(p => p.text)).size).toBe(phrases.length)
    const ids = allClips().map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('makes the same id from the same text, in the same form', () => {
    expect(phraseId('ไก่')).toBe(phraseId('ไก่'))
    expect(phraseId('ไก่')).toMatch(/^phrase-[0-9a-f]{8}$/)
    expect(phraseId('ไก่')).not.toBe(phraseId('ไข่'))
  })

  it('covers the words, syllables, examples, chants and slide examples', () => {
    const kinds = new Set(phraseClips().map(p => p.kind))
    expect([...kinds].sort()).toEqual(['chant', 'syllable', 'word'])
    const texts = new Set(phraseClips().map(p => p.text))
    for (const t of ['สวัสดี', 'ไก่', 'บ้าน']) expect(texts.has(t), t).toBe(true)
    // A single letter plays its letter name instead.
    expect(texts.has('ก')).toBe(false)
  })
})

describe('recorded clips', () => {
  const audioDir = new URL('public/audio/', root)
  const files = existsSync(audioDir) ? readdirSync(audioDir).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)) : []

  it('has a file for every recorded clip, and no file without one', () => {
    expect([...files].sort()).toEqual([...recordedItems].sort())
  })

  it('records clips only for things the app says, made from their current text', () => {
    const text = new Map(allClips().map(c => [c.id, c.text]))
    for (const [id, hash] of Object.entries(recordedClips.clips)) {
      expect(text.has(id), `${id} is no longer said anywhere: run pnpm voices generate to remove it`).toBe(true)
      expect(hash, `${id} was made from older text: regenerate it`).toBe(clipHash(recordedClips.voice!, text.get(id)!))
    }
    if (recordedItems.size) expect(recordedClips.voice).toMatch(/^th-TH-Chirp3-HD-/)
  })

  it('has clips that start with the voice, not a silence', () => {
    if (recordedItems.size) expect(recordedClips.trimmed, 'Some clips start with a silence: run pnpm voices trim').toBe(TRIM_VERSION)
  })

  it('has a file for every audition clip', () => {
    const manifestFile = new URL('public/voice-review/audition.json', root)
    if (!existsSync(manifestFile)) return
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as AuditionManifest
    for (const voice of manifest.voices) {
      for (const item of manifest.items) expect(existsSync(new URL(`public/voice-review/${voice}/${item.id}.mp3`, root)), `${voice}/${item.id}`).toBe(true)
    }
  })
})

describe('voice-clip plan', () => {
  const items = [{ id: 'a', text: 'กอ' }, { id: 'b', text: 'ขอ' }, { id: 'c', text: 'คอ' }]
  const done = { voice: VOICE, clips: { a: clipHash(VOICE, 'กอ'), b: clipHash(VOICE, 'old text'), gone: 'x' } }

  it('names voices both ways', () => {
    expect(fullVoiceName('Kore')).toBe(VOICE)
    expect(fullVoiceName(VOICE)).toBe(VOICE)
    expect(shortVoiceName(VOICE)).toBe('Kore')
  })

  it('auditions the female Thai Chirp 3 HD voices only', () => {
    expect(auditionVoices([
      { name: 'th-TH-Chirp3-HD-Zephyr', languageCodes: ['th-TH'], ssmlGender: 'FEMALE' },
      { name: 'th-TH-Chirp3-HD-Charon', languageCodes: ['th-TH'], ssmlGender: 'MALE' },
      { name: 'th-TH-Standard-A', languageCodes: ['th-TH'], ssmlGender: 'FEMALE' },
      { name: 'th-TH-Chirp3-HD-Aoede', languageCodes: ['th-TH'], ssmlGender: 'FEMALE' },
    ])).toEqual(['th-TH-Chirp3-HD-Aoede', 'th-TH-Chirp3-HD-Zephyr'])
  })

  it('hashes the voice and the text', () => {
    expect(clipHash(VOICE, 'กอ')).toBe(clipHash(VOICE, 'กอ'))
    expect(clipHash(VOICE, 'กอ')).not.toBe(clipHash(VOICE, 'ขอ'))
    expect(clipHash(VOICE, 'กอ')).not.toBe(clipHash('th-TH-Chirp3-HD-Aoede', 'กอ'))
  })

  it('makes new and changed clips, keeps current ones and drops old items', () => {
    const plan = planGeneration(items, done, VOICE)
    expect(plan.generate.map(c => c.id)).toEqual(['b', 'c'])
    expect(plan.unchanged).toEqual(['a'])
    expect(plan.remove).toEqual(['gone'])
  })

  it('remakes a clip whose file is missing', () => {
    expect(planGeneration(items, done, VOICE, { missing: new Set(['a']) }).generate.map(c => c.id)).toContain('a')
  })

  it('makes only the named clips with --only, and everything with --force', () => {
    expect(planGeneration(items, done, VOICE, { only: ['a'] }).generate.map(c => c.id)).toEqual(['a'])
    expect(planGeneration(items, done, VOICE, { force: true }).generate).toHaveLength(3)
  })

  it('remakes everything for a new voice', () => {
    expect(planGeneration(items, done, 'th-TH-Chirp3-HD-Aoede').generate).toHaveLength(3)
  })

  it('writes the next recorded.json sorted, without removed or old-voice clips', () => {
    const next = nextRecorded(done, VOICE, [{ id: 'c', text: 'คอ' }], ['gone'])
    expect(Object.keys(next.clips)).toEqual(['a', 'b', 'c'])
    expect(next.clips.c).toBe(clipHash(VOICE, 'คอ'))
    expect(nextRecorded(done, 'th-TH-Chirp3-HD-Aoede', [{ id: 'a', text: 'กอ' }], []).clips).toEqual({ a: clipHash('th-TH-Chirp3-HD-Aoede', 'กอ') })
  })

  it('records the clips as trimmed only when every one of them is', () => {
    // New clips are trimmed as they're made; clips kept from before are trimmed only if the file said so.
    expect(nextRecorded(done, VOICE, [{ id: 'c', text: 'คอ' }], []).trimmed).toBeUndefined()
    expect(nextRecorded({ ...done, trimmed: TRIM_VERSION }, VOICE, [{ id: 'c', text: 'คอ' }], []).trimmed).toBe(TRIM_VERSION)
    expect(nextRecorded(done, VOICE, [{ id: 'a', text: 'กอ' }, { id: 'b', text: 'ขอ' }], ['gone']).trimmed).toBe(TRIM_VERSION)
    expect(nextRecorded(done, 'th-TH-Chirp3-HD-Aoede', [{ id: 'a', text: 'กอ' }], []).trimmed).toBe(TRIM_VERSION)
  })
})

describe('clip review notes', () => {
  const labels: NotesLabels = {
    title: 'Notes',
    favourite: 'Favourite voice',
    audition: 'Choosing a voice',
    clips: 'Clips',
    checked: c => `Checked ${c.checked} of ${c.total}: ${c.ok} OK, ${c.wrong} wrong`,
    wrong: 'Wrong:',
    noNote: '(no note)',
    comment: 'Other comments',
  }
  const fofa = { id: 'fo_fa', written: 'ฝ', name: 'fɔ̌ɔ fǎa', text: 'ฝอ ฝา', hash: 'abc' }
  const kokai = { id: 'ko_kai', written: 'ก', name: 'gɔɔ gài', text: 'กอ ไก่', hash: 'def' }

  it('keys clips by hash, so a regenerated clip is unchecked again', () => {
    expect(clipKey(fofa)).toBe('clip:fo_fa:abc')
    expect(clipKey({ ...fofa, hash: 'new' })).not.toBe(clipKey(fofa))
    expect(clipKey({ id: 'fo_fa', voice: 'Kore' })).toBe('audition:Kore:fo_fa')
  })

  it('reads stored marks defensively', () => {
    expect(parseReview(null)).toEqual(emptyReview())
    expect(parseReview({ marks: { a: { verdict: 'ok', note: '' }, b: { verdict: 'maybe' }, c: null }, favourite: 'Kore', comments: { voices: 7, clips: 'ok' } }))
      .toEqual({ ...emptyReview(), marks: { a: { verdict: 'ok', note: '' } }, favourite: 'Kore', comments: { clips: 'ok' } })
    // Stage 6.5.4: the reviewer's name and when each page last sent.
    expect(parseReview({ reviewer: 'Nok', lastSent: { clips: { at: '2026-12-16T10:00:00Z', ref: 'a1b2c3d4' }, voices: { at: 3 } } }))
      .toMatchObject({ reviewer: 'Nok', lastSent: { clips: { at: '2026-12-16T10:00:00Z', ref: 'a1b2c3d4' } } })
  })

  it('keeps the one comment from before the pages were split, as the clips page\'s', () => {
    expect(parseReview({ marks: {}, comment: 'Lovely' }).comments).toEqual({ clips: 'Lovely' })
  })

  it('lists the favourite voice, counts and every wrong clip with its id and text', () => {
    const state = {
      ...emptyReview(),
      favourite: 'Kore',
      marks: {
        [clipKey(fofa)]: { verdict: 'wrong' as const, note: 'says ฝอ twice' },
        [clipKey(kokai)]: { verdict: 'ok' as const, note: '' },
        'audition:Aoede:fo_fa': { verdict: 'wrong' as const, note: '' },
      },
    }
    const notes = reviewNotes([{ ...fofa, voice: 'Aoede', hash: undefined }], [fofa, kokai], state, labels, ' Lovely voice ')
    expect(notes).toBe([
      'Notes',
      '',
      'Choosing a voice',
      'Favourite voice: Kore',
      'Wrong:',
      '- Aoede · ฝ fɔ̌ɔ fǎa [fo_fa] “ฝอ ฝา”: (no note)',
      '',
      'Clips',
      'Checked 2 of 2: 1 OK, 1 wrong',
      'Wrong:',
      '- ฝ fɔ̌ɔ fǎa [fo_fa] “ฝอ ฝา”: says ฝอ twice',
      '',
      'Other comments:',
      'Lovely voice',
    ].join('\n'))
  })
})

// Only where ffmpeg is installed (the voice script's machine); Cloudflare's build has none.
const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return true
  }
  catch {
    return false
  }
})()

describe.skipIf(!hasFfmpeg)('trimming clips', () => {
  // A third of a second of silence, then a tone standing in for the voice, as Google sends it (WAV).
  // Made in beforeAll, not here: Vitest runs this body even when the suite is skipped, to list its tests,
  // so building it here failed every run without ffmpeg (Cloudflare's build), and nothing was deployed.
  let clip: Buffer
  beforeAll(() => {
    clip = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono:d=0.3',
      '-f', 'lavfi', '-i', 'sine=f=440:r=24000:d=0.5', '-filter_complex', '[0][1]concat=n=2:v=0:a=1', '-f', 'wav', 'pipe:1'])
  })

  it('starts the clip with the voice', async () => {
    expect(await leadingSilence(clip)).toBeGreaterThan(0.25)
    const mp3 = await trimmedMp3(clip)
    expect(mp3.subarray(0, 3).toString() === 'ID3' || mp3[0] === 0xFF).toBe(true)
    expect(await leadingSilence(mp3)).toBeLessThan(0.03)
  })

  it('leaves a clip that already starts with the voice as it is', async () => {
    const once = await trimmedMp3(clip)
    expect(await leadingSilence(await trimmedMp3(once))).toBeLessThan(0.03)
  })
})
