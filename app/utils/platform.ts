export type Platform = 'android' | 'ios' | 'windows' | 'mac' | 'other'

/** Best guess at the visitor's OS, for showing the right help. Only used in the browser. */
export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/android/i.test(ua)) return 'android'
  // iPadOS reports itself as a Mac, but has a touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && maxTouchPoints > 1)) return 'ios'
  if (/windows/i.test(ua)) return 'windows'
  if (/macintosh|mac os x/i.test(ua)) return 'mac'
  return 'other'
}

/**
 * Safari on iPhone or iPad, in a browser tab: Safari deletes a site's data after 7 days of use without a visit
 * to it, so the save reminders start earlier there (Stage 5.3). An app added to the Home Screen keeps its own
 * data (`standalone`). Chrome, Firefox and Edge on iOS name themselves in the user agent (CriOS, FxiOS, EdgiOS).
 */
export function isSafariTab(ua: string, maxTouchPoints: number, standalone: boolean): boolean {
  return !standalone && detectPlatform(ua, maxTouchPoints) === 'ios' && !/crios|fxios|edgios/i.test(ua)
}
