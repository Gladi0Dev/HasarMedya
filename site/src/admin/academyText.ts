import { EDIT_LIMITS as L, type CourseProblem, type LessonProblem } from '../features/academy/types'
import type { Messages } from '../i18n/en'

/** A course form problem as a sentence in the current language. */
export function courseProblemText(t: Messages, problem: CourseProblem): string {
  const p = t.admin.academy.problems
  const tr = t.admin.turkish
  const en = t.admin.english
  switch (problem) {
    case 'slug':
      return p.slug(L.slugMin, L.slugMax)
    case 'title-tr':
      return p.title(tr, L.courseTitleMin, L.titleMax)
    case 'title-en':
      return p.title(en, L.courseTitleMin, L.titleMax)
    case 'summary-tr':
      return p.summary(tr, L.summaryMax)
    case 'summary-en':
      return p.summary(en, L.summaryMax)
    case 'level':
      return p.level
    case 'position':
      return p.position(L.positionMax)
    case 'cover':
      return t.covers.invalid
  }
}

/** A lesson or quiz problem as a sentence; question numbers start at 1 for the reader. */
export function lessonProblemText(t: Messages, problem: LessonProblem): string {
  const p = t.admin.academy.problems
  const tr = t.admin.turkish
  const en = t.admin.english
  const n = (problem.question ?? 0) + 1
  switch (problem.code) {
    case 'title-tr':
      return p.title(tr, L.lessonTitleMin, L.titleMax)
    case 'title-en':
      return p.title(en, L.lessonTitleMin, L.titleMax)
    case 'body-tr':
      return p.body(tr, L.bodyMax)
    case 'body-en':
      return p.body(en, L.bodyMax)
    case 'minutes':
      return p.minutes(L.minutesMin, L.minutesMax)
    case 'quiz-count':
      return p.questions(L.questionsMax)
    case 'cover':
      return t.covers.invalid
    case 'prompt-tr':
      return p.prompt(n, tr, L.promptMin, L.promptMax)
    case 'prompt-en':
      return p.prompt(n, en, L.promptMin, L.promptMax)
    case 'options-count':
      return p.optionsCount(n, L.optionsMin, L.optionsMax)
    case 'options-mismatch':
    case 'option-empty':
      return p.optionEmpty(n)
    case 'option-long':
      return p.optionLong(n, L.optionMax)
    case 'correct':
      return p.correct(n)
  }
}
