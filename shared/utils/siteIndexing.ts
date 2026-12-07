/**
 * Whether search engines may index a build published at `siteUrl`.
 *
 * Only a real domain is indexable. Local builds and Cloudflare's workers.dev addresses (the tester trial and
 * every preview address) are not, so the site address is the one setting that switches indexing on at launch.
 */
export function isIndexableSite(siteUrl: string): boolean {
  let host: string
  try {
    host = new URL(siteUrl).hostname.toLowerCase()
  }
  catch {
    return false
  }
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')) return false
  return !(host === 'workers.dev' || host.endsWith('.workers.dev'))
}
