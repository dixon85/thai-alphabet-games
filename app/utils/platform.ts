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

/**
 * How this browser installs a web app when the page can't offer a prompt (Stage 5.4.1), for a line of
 * instructions in Settings. Chrome, Edge and Samsung Internet hand the page a prompt instead
 * (composables/useInstall.ts), and Safari on iPhone and iPad gets the how-to.
 * - 'firefoxWindows': the Add to taskbar button in the address bar (Firefox's web apps, Windows only);
 * - 'firefoxAndroid': Firefox's menu, Add to Home screen;
 * - 'macSafari': File → Add to Dock (Safari 17 and later on a Mac).
 */
export type ManualInstall = 'firefoxWindows' | 'firefoxAndroid' | 'macSafari'

export function manualInstall(ua: string, maxTouchPoints: number): ManualInstall | null {
  const platform = detectPlatform(ua, maxTouchPoints)
  if (/firefox\//i.test(ua) && !/seamonkey/i.test(ua)) {
    if (platform === 'windows') return 'firefoxWindows'
    if (platform === 'android') return 'firefoxAndroid'
    return null
  }
  if (platform === 'mac' && /safari\//i.test(ua) && !/chrome|chromium|edg\/|opr\/|firefox/i.test(ua)) {
    const version = Number(/version\/(\d+)/i.exec(ua)?.[1] ?? 0)
    return version >= 17 ? 'macSafari' : null
  }
  return null
}
