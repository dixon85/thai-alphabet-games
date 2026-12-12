/**
 * The sitemap for search engines (Stage 6.2): every prerendered page that may be indexed, by its full address.
 * Pages kept out of search (a robots noindex meta, or headers.ts's NOINDEX_PAGES: lessons, practice, results,
 * Settings…) are left out, so the sitemap and the pages agree. No lastmod: a date that isn't the page's real last change is worse than none.
 */

/** Whether a prerendered page asks not to be indexed (usePageSeo's robots meta). */
export function isNoindex(html: string): boolean {
  return /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html)
}

/** A path that's a page of its own, not a file or Nuxt's internal routes. */
export function isPagePath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('/_') && !/^\/(200|404)(\/|\.|$)/.test(path) && !/\.\w+$/.test(path)
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** sitemap.xml for these paths on the site's address, in order, without duplicates. */
export function sitemap(siteUrl: string, paths: Iterable<string>): string {
  const base = siteUrl.replace(/\/+$/, '')
  const urls = [...new Set(paths)].sort().map(path => `  <url><loc>${escape(base + (path === '/' ? '/' : path))}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

/** robots.txt with the sitemap's address added at the end. */
export function robotsWithSitemap(robots: string, siteUrl: string): string {
  return `${robots.trimEnd()}\n\nSitemap: ${siteUrl.replace(/\/+$/, '')}/sitemap.xml\n`
}
