import { readFileSync } from 'node:fs'

// `virtual:recorded-ids`: the ids of the voice clips in content/recorded.json, without their hashes (Stage 6.4).
// The app only needs to know which items have a clip; the hashes are for `pnpm voices` and the clip review page,
// which import the whole file. Bundled in full on every page, the hashes were about 3 KB gzipped of a 329-clip
// file, and put the introduction's page over its 180 KB JavaScript budget.

const ID = 'virtual:recorded-ids'
const RESOLVED = `\0${ID}`

/** The parts of a Vite plugin used here (vite isn't a direct dependency, so its types aren't importable). */
export interface RecordedIdsPlugin {
  name: string
  enforce: 'pre'
  resolveId: (id: string) => string | undefined
  load: (this: { addWatchFile: (file: string) => void }, id: string) => string | undefined
}

export function recordedIdsPlugin(recordedFile: string): RecordedIdsPlugin {
  return {
    name: 'recorded-ids',
    enforce: 'pre',
    resolveId: (id: string) => (id === ID ? RESOLVED : undefined),
    load(id: string) {
      if (id !== RESOLVED) return
      this.addWatchFile(recordedFile)
      const { clips = {} } = JSON.parse(readFileSync(recordedFile, 'utf8')) as { clips?: Record<string, string> }
      return `export default ${JSON.stringify(Object.keys(clips).sort())}`
    },
  }
}
