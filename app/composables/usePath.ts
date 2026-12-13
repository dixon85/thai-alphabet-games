import type { LessonRef, Unit } from '#shared/types/content'
import { itemsInLessonOrder, lessonsOf, unitById, type conceptIds } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import { learnedItems, nextStep, type NextStep, type PathState } from '~/utils/lessonPlan'

/** The learner's place on the path, from saved progress (empty until it has loaded in the browser). */
export function usePathState() {
  const progress = useProgressStore()
  return computed<PathState>(() => ({
    lessons: progress.data.lessons,
    results: progress.data.results,
    placement: progress.data.placement,
    skipKeyboard: ['yes', 'phone', 'skipped'].includes(progress.data.typing ?? ''),
  }))
}

/** Names for units, lessons and next steps. */
export function usePathNames() {
  const { t } = useI18n()
  const localePath = useLocalePath()

  function unitName(unit: Unit): string {
    const n = unit.id.split('-')[1] ?? ''
    switch (unit.kind) {
      case 'intro': return t('lessons.unit.intro')
      case 'keyboard': return t('lessons.unit.keyboard')
      case 'set': return t('lessons.unit.set', { n })
      case 'concept': return t('lessons.unit.concept', { n })
      case 'vowelSet': return t('lessons.unit.vowelSet', { n: n.toUpperCase() })
    }
  }

  /** What a unit teaches, in a few words: its letters and vowels, or its concepts. */
  function unitTopic(unit: Unit): string {
    if (unit.kind === 'intro') return t('lessons.unit.introTopic')
    if (unit.kind === 'keyboard') return t('lessons.unit.keyboardTopic')
    if (unit.kind === 'concept') return unit.concepts.map(c => t(`content.concept.${c}.title`)).join(', ')
    return itemsInLessonOrder(unit).map(id => letterById.get(id)?.char ?? vowelById.get(id)!.form).join(' ')
  }

  function lessonName(lesson: LessonRef): string {
    switch (lesson.kind) {
      case 'letter': {
        const l = letterById.get(lesson.item)!
        return `${l.char} ${l.nameRoman}`
      }
      case 'vowel': {
        const v = vowelById.get(lesson.item)!
        return `${v.form} ${v.roman}`
      }
      case 'concept': return t(`content.concept.${lesson.item as (typeof conceptIds)[number]}.title`)
      case 'keyboard': return t(`lessons.keyboard.${lesson.item}`)
      case 'intro': return t(`lessons.intro.${lesson.item}`)
    }
  }

  /** A lesson in a few characters, for bars and labels: ข, เ-ีย, Mai ek (◌่), Home position. */
  function lessonShort(lesson: LessonRef): string {
    if (lesson.kind === 'letter') return letterById.get(lesson.item)!.char
    if (lesson.kind === 'vowel') return vowelById.get(lesson.item)!.form
    return lessonName(lesson)
  }

  /** "Set 2 · ฉ chɔ̌ɔ chìng": the unit, then the lesson. */
  const lessonInUnit = (lesson: LessonRef, unit: Unit) => `${unitName(unit)} · ${lessonName(lesson)}`

  /** The next step, the same on the home page and /lessons: "Set 2 · ฉ chɔ̌ɔ chìng", "Set 2 · Set practice". */
  const stepLabel = (step: NextStep) => (step.kind === 'lesson'
    ? lessonInUnit(step.lesson, unitById.get(step.lesson.unitId)!)
    : `${unitName(unitById.get(step.unitId)!)} · ${t('lessons.setPractice')}`)

  const lessonPath = (lesson: LessonRef) => localePath(`/lessons/${lesson.unitId}/${lesson.item}`)
  const stepPath = (step: NextStep) => (step.kind === 'lesson' ? lessonPath(step.lesson) : localePath(`/lessons/${step.unitId}/practice`))

  return { unitName, unitTopic, lessonName, lessonShort, lessonInUnit, stepLabel, lessonPath, stepPath, lessonsOf }
}

/** The recommended next step, or null when the path is finished. */
export function useNextStep() {
  const state = usePathState()
  return computed(() => nextStep(state.value))
}

/** Letters and vowels learned in lessons (or known from the placement check): the only ones reviewed. */
export function useLearned() {
  const progress = useProgressStore()
  return computed(() => learnedItems(progress.data.lessons, progress.data.placement))
}
