import type { Ref } from 'vue'
import { letterById } from '#content/letters'
import { typingWeakest } from '#shared/utils/mastery'
import { drill } from '~/utils/drills'
import { lessonText, typingLessons, type TypingText } from '~/utils/typing'

/** The lesson id of "Practise my weakest". */
export const WEAKEST = 'weakest'
/** Typing answers needed before the weak letters are known. */
export const WEAKEST_AFTER = 50

/**
 * Which Typing Dojo lesson the start card offers. "Practise my weakest" appears once there is enough typing to
 * know the weak letters; until a lesson is picked, it's the default when available, otherwise the first lesson
 * without a best. Freestyle remembers the choice; `lessonId` is the starting choice elsewhere.
 */
export function useTypingLessonChoice(freestyle: Ref<boolean>, lessonId: string) {
  const { t } = useI18n()
  const settings = useSettingsStore()
  const progress = useProgressStore()
  const stored = useGameOption('typing-dojo', 'lesson', lessonId, { remember: freestyle, allowed: [...typingLessons.map(l => l.id), WEAKEST] })

  const typedSoFar = computed(() => progress.data.attempts.filter(a => a.game === 'typing-dojo').length)
  // From typing answers only: the letters whose keys are missed most often lately.
  const weakChars = computed(() => typingWeakest(progress.data.attempts).map(id => letterById.get(id)?.char).filter((c): c is string => !!c).slice(0, 8))
  const hasWeakest = computed(() => typedSoFar.value >= WEAKEST_AFTER && weakChars.value.length >= 3)
  const firstUnfinished = computed(() => typingLessons.find(l => !progress.hasBestFor('typing-dojo', `${l.id}/`))?.id ?? typingLessons[0]!.id)

  const lesson = computed<string>({
    get: () => {
      if (freestyle.value && settings.settings.gameOptions['typing-dojo']?.lesson === undefined) return hasWeakest.value ? WEAKEST : firstUnfinished.value
      return stored.value === WEAKEST && !hasWeakest.value ? firstUnfinished.value : stored.value
    },
    set: (v) => { stored.value = v },
  })

  const options = computed(() => [
    ...(hasWeakest.value ? [{ value: WEAKEST, label: t('typingDojo.lessons.weakest') }] : []),
    ...typingLessons.map(l => ({ value: l.id, label: t(`typingDojo.lessons.${l.id}`) })),
  ])

  /** A lesson's text, and the id it was played as (an unknown id, or Weakest when it's gone, gives another). */
  function textFor(id: string): { id: string, text: TypingText } {
    if (id === WEAKEST && hasWeakest.value) return { id: WEAKEST, text: [{ text: drill(weakChars.value.join(''), { groups: 10 }), say: 'keys' }] }
    const chosen = typingLessons.find(l => l.id === id) ?? typingLessons[0]!
    return { id: chosen.id, text: lessonText(chosen) }
  }

  return { lesson, options, textFor }
}
