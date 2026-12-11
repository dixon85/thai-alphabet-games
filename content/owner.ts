/**
 * Who runs the site (Stage 5.5): published on /privacy, /terms and /about, as the UK GDPR's right to be informed
 * and the E-Commerce Regulations 2002 ask. Change them here; every page reads them from this file.
 */
export const owner = {
  /** The person responsible for the site: a sole trader, and the data controller. */
  name: 'Ben Dixon',
  email: 'ben.dixon.dev@gmail.com',
  /**
   * A postal address where Ben can be reached (the E-Commerce Regulations ask for a geographic address).
   * Until it's set, the pages show only the country, and a build for the real domain stops (nuxt.config.ts),
   * so the site can't launch without it. A virtual business address keeps a home address off the web.
   */
  address: '8 Elizabeth Avenue, Bridport, DT6 5BA' as string | null,
  country: 'United Kingdom',
  /** The Ko-fi page for tips. Until it's set, the "Support this app" links aren't shown. */
  koFi: 'https://ko-fi.com/bendixon' as string | null,
  /**
   * Where Umami Cloud keeps the usage statistics: the region chosen when the Umami account was made
   * (EU is recommended). The privacy notice names it.
   */
  analyticsRegion: 'the European Union (Germany)',
  /** When /privacy and /terms last changed in substance (YYYY-MM-DD). */
  legalUpdated: '2026-12-11',
} as const
