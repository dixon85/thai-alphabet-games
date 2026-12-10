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

/**
 * Why a site address can't be right for this Worker, or null (Stage 5.4.2). A workers.dev address starts with the
 * Worker's name (`<worker>.<subdomain>.workers.dev`, or `<branch>-<worker>.…` for a preview), so one naming
 * another Worker is a mistake: canonical links, and the manifest that lets a tab tell the app is installed, would
 * name a site that isn't this one. Other addresses (a domain, localhost) can't be checked this way.
 */
export function siteUrlProblem(siteUrl: string, workerName: string): string | null {
  let host: string
  try {
    host = new URL(siteUrl).hostname.toLowerCase()
  }
  catch {
    return `NUXT_PUBLIC_SITE_URL isn't a web address: ${siteUrl}`
  }
  if (!host.endsWith('.workers.dev')) return null
  const first = host.split('.')[0]!
  if (first === workerName || first.endsWith(`-${workerName}`)) return null
  return `NUXT_PUBLIC_SITE_URL (${siteUrl}) is the address of a Worker called "${first}", but this one is "${workerName}" (wrangler.jsonc). Set it to https://${workerName}.<your-subdomain>.workers.dev in Cloudflare: Worker → Settings → Build → Variables and secrets.`
}
