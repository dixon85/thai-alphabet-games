import { expect, test } from '@playwright/test'

// The audio latency test (/review/latency, Stage 5.4.3), end to end in Chromium. There's no speaker or microphone
// here, so the page's clicks are fed back into its "microphone" through a fixed 250 ms delay, standing in for a
// slow Bluetooth speaker: the page should measure about 250 ms.
test.skip(({ browserName }) => browserName !== 'chromium', 'Web Audio wiring patched in Chromium only')

test('measures the delay a speaker adds', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      loop: DelayNode
      constructor(options?: AudioContextOptions) {
        super(options)
        this.loop = this.createDelay(2)
        this.loop.delayTime.value = 0.25
      }

      // The "microphone" hears whatever the clicks play, 250 ms later.
      override createMediaStreamSource(): MediaStreamAudioSourceNode {
        return this.loop as unknown as MediaStreamAudioSourceNode
      }
    }
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const ctx = this.context as AudioContext & { loop?: DelayNode }
      if (this instanceof AudioBufferSourceNode && args[0] === ctx.destination && ctx.loop) connect.call(this, ctx.loop)
      return connect.apply(this, args)
    } as typeof AudioNode.prototype.connect
    navigator.mediaDevices.getUserMedia = async () => new MediaStream()
  })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))

  const response = await page.goto('/review/latency')
  // Only this page may use the microphone.
  expect(response?.headers()['permissions-policy']).toContain('microphone=(self)')
  await page.getByRole('button', { name: 'Run the baseline' }).click()
  await expect(page.getByRole('row', { name: /Phone speaker/ })).toBeVisible()
  // The buttons come back once the six clicks are done.
  await expect(page.getByRole('button', { name: 'Run the baseline' })).toBeEnabled({ timeout: 30_000 })

  const typical = Number((await page.getByRole('row', { name: /Phone speaker/ }).getByRole('cell').first().textContent())!.replace(' ms', ''))
  expect(typical).toBeGreaterThan(245)
  expect(typical).toBeLessThan(290)
  await expect(page.getByRole('row', { name: /Phone speaker/ }).getByRole('cell').last()).toHaveText('0') // none missed
  expect(errors).toEqual([])
})

test('the rest of the site still may not use the microphone', async ({ request }) => {
  const home = await request.get('/')
  expect(home.headers()['permissions-policy']).toContain('microphone=()')
})
