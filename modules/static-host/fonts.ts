/**
 * Font preloads for the pages rendered in the browser (Stage 6.2.2). app.vue asks for the five fonts every page
 * uses with the HTML, so they arrive before text is drawn and nothing moves when they swap in. A page with
 * `ssr: false` (Settings, lessons, the placement check) is prerendered as an empty shell that app.vue never adds
 * to, so its fonts were found only once the app had drawn text, and swapping them in moved the page (a layout
 * shift of 0.09 on Settings in GitHub's Lighthouse run). The build copies the other pages' preloads into those
 * shells: the same files, so nothing loads twice.
 */

const FONT_PRELOAD = /<link\b[^>]*\brel="preload"[^>]*\bas="font"[^>]*>/g

/** The font preload tags in a page. */
export function fontPreloads(html: string): string[] {
  return html.match(FONT_PRELOAD) ?? []
}

/** The page with these preloads at the start of its head, unless it has its own. */
export function withFontPreloads(html: string, links: readonly string[]): string {
  if (!links.length || fontPreloads(html).length) return html
  return html.replace(/<head>/, `<head>${links.join('')}`)
}
