<script setup lang="ts">
import { type Chunk, onset, peak, between, type Round, summarise, threshold } from '~/utils/latency'

// Audio latency test (Stage 5.4.3): how long a sound takes to reach a speaker, for example a car's Bluetooth.
// The page plays short clicks through Web Audio, the same way the app plays its clips, and listens for them with
// the microphone on the same audio clock (utils/latency.ts). First a baseline on the phone's own speaker, then
// the speaker being tested: clicks 1.5 s apart, then 6 s apart, to show whether a speaker that sleeps between
// sounds is slower to answer. The microphone's sound stays in the page: never saved or sent.
// Trial site and previews only (nuxt.config.ts reviewRoutes); not linked from anywhere. Its own
// Permissions-Policy allows the microphone (modules/static-host/headers.ts).
definePageMeta({ breadcrumbs: [{ labelKey: 'latencyTest.crumb' }] })
usePageSeo({ titleKey: 'latencyTest.title', descriptionKey: 'latencyTest.description', noindex: true })

const { t } = useI18n()
const settings = useSettingsStore()
// Registers the page as playing sound, so "Keep speakers awake" behaves as it does in the app.
useAudio()

const ROUNDS = {
  baseline: { clicks: 6, gap: 1.5 },
  short: { clicks: 8, gap: 1.5 },
  long: { clicks: 4, gap: 6 },
} as const
type RoundName = keyof typeof ROUNDS
/** Listen this long after a click for it to come back. */
const LISTEN_S = 1.4

const results = reactive<Partial<Record<RoundName, Round>>>({})
const running = ref<RoundName | null>(null)
const progress = ref(0)
const error = ref<'denied' | 'unsupported' | 'policy' | null>(null)
const copied = ref(false)

let ctx: AudioContext | null = null
let stream: MediaStream | null = null
let click: AudioBuffer | null = null
const chunks: Chunk[] = []

/** A 10 ms burst of noise, fading fast: short and sharp, easy to find in a recording. */
function makeClick(c: AudioContext): AudioBuffer {
  const length = Math.round(c.sampleRate * 0.01)
  const buffer = c.createBuffer(1, length, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.9 * (1 - i / length)
  return buffer
}

async function setUp(): Promise<boolean> {
  if (ctx) return true
  // The page was reached inside the app, under another page's Permissions-Policy: load it on its own.
  const policy = (document as Document & { featurePolicy?: { allowsFeature: (f: string) => boolean } }).featurePolicy
  if (policy && !policy.allowsFeature('microphone')) {
    error.value = 'policy'
    window.location.reload()
    return false
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') {
    error.value = 'unsupported'
    return false
  }
  try {
    // Echo cancelling, noise reduction and automatic gain would remove or reshape the click.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  }
  catch {
    error.value = 'denied'
    return false
  }
  const c = new AudioContext({ latencyHint: 'interactive' })
  await c.resume()
  await c.audioWorklet.addModule('/latency-recorder.js')
  const recorder = new AudioWorkletNode(c, 'latency-recorder')
  recorder.port.onmessage = (e: MessageEvent<Chunk>) => {
    chunks.push(e.data)
    // About a minute of sound is plenty: older blocks are dropped.
    if (chunks.length > 25_000) chunks.splice(0, 5_000)
  }
  c.createMediaStreamSource(stream).connect(recorder)
  // The worklet runs only while connected onwards; silent, so nothing is heard twice.
  const mute = c.createGain()
  mute.gain.value = 0
  recorder.connect(mute).connect(c.destination)
  ctx = c
  click = makeClick(c)
  error.value = null
  return true
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function run(name: RoundName) {
  if (running.value || !(await setUp())) return
  const c = ctx!
  const { clicks, gap } = ROUNDS[name]
  running.value = name
  progress.value = 0
  copied.value = false
  const round: Round = { heard: [], missed: 0 }
  // Let the microphone settle before the first click.
  await sleep(500)
  for (let i = 0; i < clicks; i++) {
    const at = c.currentTime + 0.3
    const source = c.createBufferSource()
    source.buffer = click
    source.connect(c.destination)
    source.start(at)
    await sleep((at - c.currentTime + LISTEN_S + 0.2) * 1000)
    // The room's noise just before the click sets how loud the click must be to count.
    const noise = peak(between(chunks, c.sampleRate, at - 0.25, at - 0.02).samples)
    const back = onset(chunks, c.sampleRate, at, at + LISTEN_S, threshold(noise))
    if (back === null) round.missed++
    else round.heard.push((back - at) * 1000)
    progress.value = i + 1
    results[name] = { ...round, heard: [...round.heard] }
    if (i < clicks - 1) await sleep(Math.max(0, gap - LISTEN_S - 0.5) * 1000)
  }
  running.value = null
}

const summaries = computed(() => Object.fromEntries((Object.keys(ROUNDS) as RoundName[]).map(n => [n, results[n] ? summarise(results[n]!.heard) : null])))
/** What the tested speaker adds to the phone's own speaker, from the typical (median) round trips. */
const added = (name: 'short' | 'long') => {
  const base = summaries.value.baseline
  const s = summaries.value[name]
  return base && s ? Math.max(0, s.median - base.median) : null
}

const report = computed(() => {
  const lines = [t('latencyTest.reportHeading', { date: new Date().toLocaleString() }), navigator.userAgent]
  lines.push(t('latencyTest.reportSetting', { state: t(settings.settings.keepSpeakersAwake ? 'latencyTest.on' : 'latencyTest.off') }))
  for (const name of Object.keys(ROUNDS) as RoundName[]) {
    const r = results[name]
    const s = summaries.value[name]
    if (!r) continue
    lines.push(`${t(`latencyTest.round.${name}`)}: ${s ? t('latencyTest.reportLine', { median: s.median, min: s.min, max: s.max }) : '–'}; ${t('latencyTest.missed', { n: r.missed })}; [${r.heard.map(Math.round).join(', ')}]`)
  }
  for (const name of ['short', 'long'] as const) {
    const a = added(name)
    if (a !== null) lines.push(t(`latencyTest.added.${name}`, { ms: a }))
  }
  return lines.join('\n')
})

async function copy() {
  try {
    await navigator.clipboard.writeText(report.value)
    copied.value = true
  }
  catch { /* the report is on screen to copy by hand */ }
}

onBeforeUnmount(() => {
  stream?.getTracks().forEach(track => track.stop())
  void ctx?.close()
})
</script>

<template>
  <article class="page latency">
    <header>
      <h1>{{ t('latencyTest.heading') }}</h1>
      <p class="lede">{{ t('latencyTest.lede') }}</p>
    </header>

    <ol class="latency__steps">
      <li>
        <p>{{ t('latencyTest.step1') }}</p>
        <button type="button" class="btn btn--primary" :disabled="!!running" @click="run('baseline')">{{ t('latencyTest.runBaseline') }}</button>
      </li>
      <li>
        <p>{{ t('latencyTest.step2') }}</p>
        <p class="latency__buttons">
          <button type="button" class="btn btn--primary" :disabled="!!running" @click="run('short')">{{ t('latencyTest.runShort') }}</button>
          <button type="button" class="btn" :disabled="!!running" @click="run('long')">{{ t('latencyTest.runLong') }}</button>
        </p>
      </li>
    </ol>

    <p class="latency__note">{{ t('latencyTest.privacy') }}</p>
    <p class="latency__note">{{ t('latencyTest.keepAwake', { state: t(settings.settings.keepSpeakersAwake ? 'latencyTest.on' : 'latencyTest.off') }) }}</p>

    <p v-if="error" class="latency__error" role="alert">{{ t(`latencyTest.error.${error}`) }}</p>
    <p v-if="running" role="status">{{ t('latencyTest.running', { round: t(`latencyTest.round.${running}`), n: progress, of: ROUNDS[running].clicks }) }}</p>

    <table v-if="Object.keys(results).length" class="latency__results">
      <thead>
        <tr>
          <th scope="col">{{ t('latencyTest.col.round') }}</th>
          <th scope="col">{{ t('latencyTest.col.typical') }}</th>
          <th scope="col">{{ t('latencyTest.col.range') }}</th>
          <th scope="col">{{ t('latencyTest.col.missed') }}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="name in (['baseline', 'short', 'long'] as const)" :key="name">
          <tr v-if="results[name]">
            <th scope="row">{{ t(`latencyTest.round.${name}`) }}</th>
            <td>{{ summaries[name] ? `${summaries[name]!.median} ms` : '–' }}</td>
            <td>{{ summaries[name] ? `${summaries[name]!.min}–${summaries[name]!.max} ms` : '–' }}</td>
            <td>{{ results[name]!.missed }}</td>
          </tr>
        </template>
      </tbody>
    </table>
    <template v-for="name in (['short', 'long'] as const)" :key="name">
      <p v-if="added(name) !== null"><strong>{{ t(`latencyTest.added.${name}`, { ms: added(name) }) }}</strong></p>
    </template>
    <p v-if="Object.values(results).some(r => r && r.missed)" class="latency__note">{{ t('latencyTest.missedHelp') }}</p>
    <p v-if="Object.keys(results).length && !running">
      <button type="button" class="btn" @click="copy">{{ t('latencyTest.copy') }}</button>
      <span v-if="copied" role="status"> {{ t('latencyTest.copied') }}</span>
    </p>
  </article>
</template>

<style scoped lang="scss">
.latency {
  display: grid;
  gap: $space-4;
  max-width: 40rem;

  > * {
    margin: 0;
  }

  &__steps {
    display: grid;
    gap: $space-4;
    padding-left: $space-5;

    p {
      margin: 0 0 $space-2;
    }
  }

  &__buttons {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }

  &__note {
    color: var(--muted);
  }

  &__error {
    color: var(--bad);
    font-weight: 600;
  }

  &__results {
    border-collapse: collapse;

    th,
    td {
      padding: $space-2 $space-3;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
  }
}
</style>
