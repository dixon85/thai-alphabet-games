import { recordedItems } from '#content/recordedItems'
import type { FeedbackContext } from '#shared/utils/feedback'
import type { FeedbackOpener } from '~/composables/useFeedback'

// Stage 6.5. Kept out of useFeedback.ts so every page's layout doesn't carry the list of recordings: only the
// form, loaded when it's opened, needs it.

/**
 * The details sent with a report, so a problem can be found again: the page, the step, the build, the browser
 * and screen, and the settings that change what a learner sees and hears. Never progress, answers or anything
 * typed elsewhere. The form lists them before anything is sent.
 */
export function feedbackContextReader() {
  const settings = useSettingsStore()
  const { locale } = useI18n()
  const config = useRuntimeConfig()
  return (opener: FeedbackOpener | null): FeedbackContext => {
    const s = settings.settings
    const media = (q: string) => window.matchMedia(q).matches
    const context: FeedbackContext = {
      page: `${location.pathname}${location.search}`,
      appVersion: config.public.appVersion,
      language: locale.value,
      browser: navigator.userAgent,
      screen: `${window.innerWidth}×${window.innerHeight}, ×${window.devicePixelRatio}`,
      touchScreen: media('(pointer: coarse)'),
      installedApp: media('(display-mode: standalone)'),
      online: navigator.onLine,
      keyboardLayout: s.keyboardLayout,
      romanisation: s.showRomanisation,
      theme: s.theme,
      motion: s.motion,
      listeningQuiz: s.listeningQuiz,
      keyboardShortcuts: s.keyboardShortcuts,
      cardTipsOff: s.seenTips.includes('card-tips-off'),
      recordings: recordedItems.size,
      deviceThaiVoice: typeof speechSynthesis !== 'undefined' && speechSynthesis.getVoices().some(v => v.lang.toLowerCase().startsWith('th')),
      voiceName: s.voiceName ?? 'first available',
      speechRate: s.speechRate,
      time: new Date().toISOString(),
    }
    if (opener?.where) context.where = opener.where
    return context
  }
}
