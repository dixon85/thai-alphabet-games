/**
 * The app's service worker and its updates (Stage 5.4; the worker is modules/static-host/worker.js).
 *
 * A deploy installs a new worker in the background, which then waits: the page running now came from the old
 * build and may still load script files only that build has. `applyUpdate` hands over to it and loads a page in
 * full from the new build. plugins/serviceWorker.client.ts does that at the next page change; `updateApp`
 * does it now, for "Get the newest version".
 */
const registration = shallowRef<ServiceWorkerRegistration | null>(null)

export function setRegistration(r: ServiceWorkerRegistration | null): void {
  registration.value = r
}

/** A new version is installed and waiting (not the first install: a page with no worker has nothing to swap). */
export function updateWaiting(): boolean {
  return !!registration.value?.waiting && !!navigator.serviceWorker?.controller
}

/** How long the new worker gets to take over before the page carries on with the version it has. */
const TAKE_OVER_MS = 3000

/**
 * The new worker takes over, then `path` loads in full from the new build: resolves true. If it hasn't taken over
 * within TAKE_OVER_MS, resolves false and nothing else happens. A new worker takes over only once the old one has
 * finished the requests it's handling; loading a page before then would queue that page behind it, and the
 * page could hang (Stage 5.4.2). The caller carries on with the current version instead.
 */
export function applyUpdate(path: string): Promise<boolean> {
  const waiting = registration.value?.waiting
  if (!waiting) return Promise.resolve(false)
  return new Promise((resolve) => {
    let settledAlready = false
    const onChange = () => {
      if (settledAlready) return
      settledAlready = true
      resolve(true)
      window.location.assign(path)
    }
    navigator.serviceWorker.addEventListener('controllerchange', onChange, { once: true })
    setTimeout(() => {
      if (settledAlready) return
      settledAlready = true
      navigator.serviceWorker.removeEventListener('controllerchange', onChange)
      resolve(false)
    }, TAKE_OVER_MS)
    waiting.postMessage({ type: 'skip-waiting' })
  })
}

/** Waits until a worker that is installing has finished (installed, or failed). */
function settled(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    if (worker.state !== 'installing') return resolve()
    worker.addEventListener('statechange', () => {
      if (worker.state !== 'installing') resolve()
    })
  })
}

/**
 * Checks for a new version and, if there is one, switches to it (the page reloads). 'latest': this is the
 * newest; 'offline': couldn't check; 'later': it's downloaded but couldn't take over yet, so it starts next time.
 */
export async function updateApp(): Promise<'updating' | 'latest' | 'offline' | 'later'> {
  const r = registration.value
  if (!r) {
    // No worker (development, or a browser without them): a reload fetches everything fresh.
    window.location.reload()
    return 'updating'
  }
  if (!updateWaiting()) {
    try {
      await r.update()
    }
    catch {
      return 'offline'
    }
    if (r.installing) await settled(r.installing)
  }
  if (!updateWaiting()) return 'latest'
  return (await applyUpdate(window.location.pathname + window.location.search)) ? 'updating' : 'later'
}
