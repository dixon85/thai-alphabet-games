/**
 * "just now", "5 minutes ago", "yesterday", "3 days ago": how long ago something happened, in the locale's own
 * words (Intl.RelativeTimeFormat). `justNow` is the text for under a minute.
 */
export function timeAgo(then: number, now: number, locale: string, justNow: string): string {
  const minutes = Math.floor((now - then) / 60_000)
  if (minutes < 1) return justNow
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (minutes < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  return rtf.format(-Math.floor(hours / 24), 'day')
}
