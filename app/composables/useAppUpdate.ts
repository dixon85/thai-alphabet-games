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

/** The new worker takes over, then `path` loads in full from the new build (after 3 s anyway, if it never says so). */
export function applyUpdate(path: string): void {
  const waiting = registration.value?.waiting
  let gone = false
  const go = () => {
    if (gone) return
    gone = true
    window.location.assign(path)
  }
  if (!waiting) return go()
  navigator.serviceWorker.addEventListener('controllerchange', go, { once: true })
  setTimeout(go, 3000)
  waiting.postMessage({ type: 'skip-waiting' })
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
 * newest; 'offline': couldn't check.
 */
export async function updateApp(): Promise<'updating' | 'latest' | 'offline'> {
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
  applyUpdate(window.location.pathname + window.location.search)
  return 'updating'
}
