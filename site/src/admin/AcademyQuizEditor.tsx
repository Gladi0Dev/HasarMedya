import { useEffect, useState } from 'react'

import { EDIT_LIMITS, QUIZ_PASS_RATIO, type QuestionInput } from '../features/academy/types'
import { useT } from '../i18n'
import { Button } from '../ui/Button'
import { Pair } from './academyFields'

const blankQuestion = (): QuestionInput => ({
  prompt: { tr: '', en: '' },
  options: [
    { tr: '', en: '' },
    { tr: '', en: '' }
  ],
  correct: 0
})

interface Props {
  value: QuestionInput[]
  onChange: (value: QuestionInput[]) => void
  /** Id prefix, so two editors on one page never share ids. */
  idPrefix: string
}

/** The quiz of one lesson. No questions means no quiz. Answers are picked with a radio per option. */
export function AcademyQuizEditor({ value, onChange, idPrefix }: Props) {
  const t = useT()
  const a = t.admin.academy
  const q = a.quiz
  // Index of a question just added, to move focus into it.
  const [focusAt, setFocusAt] = useState<number | null>(null)

  useEffect(() => {
    if (focusAt === null) return
    document.getElementById(`${idPrefix}-q${focusAt}-prompt-tr`)?.focus()
    setFocusAt(null)
  }, [focusAt, idPrefix])

  const update = (i: number, next: QuestionInput) => onChange(value.map((x, j) => (j === i ? next : x)))

  const move = (i: number, delta: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + delta, 0, item)
    onChange(next)
  }

  const removeOption = (i: number, k: number) => {
    const item = value[i]
    const options = item.options.filter((_, j) => j !== k)
    // Keep pointing at the same answer; if the answer itself was removed, fall back to the first option.
    const correct = item.correct === k ? 0 : item.correct > k ? item.correct - 1 : item.correct
    update(i, { ...item, options, correct })
  }

  return (
    <fieldset className="acad-admin__quiz">
      <legend className="field__label">{q.title}</legend>
      <p className="afield__hint">{q.intro(Math.round(QUIZ_PASS_RATIO * 100))}</p>

      {value.map((item, i) => {
        const base = `${idPrefix}-q${i}`
        return (
          <fieldset key={i} className="acad-admin__question">
            <legend className="acad-admin__question-title">{q.question(i + 1)}</legend>
            <div className="acad-admin__question-tools">
              <button type="button" className="icon-btn icon-btn--small" disabled={i === 0} onClick={() => move(i, -1)}>
                <span aria-hidden="true">↑</span>
                <span className="sr-only">{q.moveUp(i + 1)}</span>
              </button>
              <button type="button" className="icon-btn icon-btn--small" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <span aria-hidden="true">↓</span>
                <span className="sr-only">{q.moveDown(i + 1)}</span>
              </button>
              <button type="button" className="text-button text-button--danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                {q.remove(i + 1)}
              </button>
            </div>

            <Pair id={`${base}-prompt`} legend={q.prompt} value={item.prompt} multiline onChange={(prompt) => update(i, { ...item, prompt })} />

            <ul className="acad-admin__options" aria-label={q.correct}>
              {item.options.map((option, k) => (
                <li key={k} className="acad-admin__option">
                  <input
                    type="radio"
                    name={`${base}-correct`}
                    checked={item.correct === k}
                    aria-label={q.correctFor(i + 1, k + 1)}
                    onChange={() => update(i, { ...item, correct: k })}
                  />
                  <div className="acad-admin__option-text">
                    {(['tr', 'en'] as const).map((lang) => (
                      <input
                        key={lang}
                        className="input"
                        lang={lang}
                        value={option[lang]}
                        placeholder={q.option(k + 1)}
                        aria-label={q.optionField(i + 1, k + 1, lang === 'tr' ? t.admin.turkish : t.admin.english)}
                        onChange={(e) =>
                          update(i, {
                            ...item,
                            options: item.options.map((o, j) => (j === k ? { ...o, [lang]: e.target.value } : o))
                          })
                        }
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn--small"
                    disabled={item.options.length <= EDIT_LIMITS.optionsMin}
                    onClick={() => removeOption(i, k)}
                  >
                    <span aria-hidden="true">×</span>
                    <span className="sr-only">{q.removeOption(i + 1, k + 1)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="text-button"
              disabled={item.options.length >= EDIT_LIMITS.optionsMax}
              onClick={() => update(i, { ...item, options: [...item.options, { tr: '', en: '' }] })}
            >
              {q.addOption}
            </button>
          </fieldset>
        )
      })}

      <div className="editor__actions">
        <Button
          size="small"
          disabled={value.length >= EDIT_LIMITS.questionsMax}
          onClick={() => {
            onChange([...value, blankQuestion()])
            setFocusAt(value.length)
          }}
        >
          {q.add}
        </Button>
      </div>
    </fieldset>
  )
}
