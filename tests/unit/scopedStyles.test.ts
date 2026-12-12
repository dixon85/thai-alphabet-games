import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Stage 6.2.3: in a scoped <style>, Vue keeps only what's inside :global(…) and drops the rest of the selector.
// `:global(:root[data-learner='returning']) .start .start__new` became `:root[data-learner=returning]`, which hid
// every page for anyone with saved progress. A selector that's partly global must be wholly inside :global().

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? vueFiles(path) : path.endsWith('.vue') ? [path] : []
  })
}

/** Selectors in scoped style blocks where something follows a :global(…). */
function partlyGlobal(source: string): string[] {
  const found: string[] = []
  for (const [, attrs, css] of source.matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)) {
    if (!/\bscoped\b/.test(attrs!)) continue
    for (const line of css!.split('\n')) {
      if (line.trim().startsWith('//')) continue
      // :global( … ) with its own parentheses balanced, then anything but the end of the selector.
      const match = line.match(/:global\((?:[^()]|\([^()]*\))*\)\s*([^\s{,][^{,]*)/)
      if (match) found.push(line.trim())
    }
  }
  return found
}

describe('scoped styles', () => {
  it('finds a selector that continues after :global(), and allows one wholly inside it', () => {
    expect(partlyGlobal('<style scoped>\n:global(:root[x]) .a { b: c }\n</style>')).toHaveLength(1)
    expect(partlyGlobal('<style scoped>\n:global(:root[x] .a:not(.b)) { b: c }\n</style>')).toEqual([])
    expect(partlyGlobal('<style>\n:global(:root[x]) .a { b: c }\n</style>')).toEqual([])
  })

  it('never put part of a selector outside :global()', () => {
    const problems = vueFiles(join(import.meta.dirname, '../../app')).flatMap(file =>
      partlyGlobal(readFileSync(file, 'utf8')).map(line => `${file.split('/app/')[1]}: ${line}`))
    expect(problems).toEqual([])
  })
})
