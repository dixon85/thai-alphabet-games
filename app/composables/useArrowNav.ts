/**
 * ← and → move to the previous or next item (letters, vowels). Through the shortcut registry, so it waits in
 * text fields and in widgets that use arrow keys themselves, and Alt + ← stays the browser's Back.
 */
export function useArrowNav(previous: MaybeRefOrGetter<string | undefined>, next: MaybeRefOrGetter<string | undefined>) {
  const go = (path: string | undefined) => {
    if (!path) return false
    void navigateTo(path)
  }
  useShortcuts({ previous: () => go(toValue(previous)), next: () => go(toValue(next)) })
}
