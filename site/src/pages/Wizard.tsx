import { useEffect, useMemo, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import { site } from '../config/site'
import type { SoundName } from '../config/sounds'
import { useContent } from '../content/store'
import { type Content, type Difficulty, type Game, MOODS, PLATFORMS, SESSIONS, pick } from '../content/types'
import { type MatchReason, type WizardAnswers, matchGames } from '../features/games/match'
import { GameMarks } from '../features/library/GameMarks'
import { saveWizardPrefs } from '../features/member/wizardPrefs'
import { awardXp } from '../features/xp/hooks'
import { dayRef } from '../features/xp/types'
import { type Messages } from '../i18n/en'
import { useI18n, useT } from '../i18n'
import { Button } from '../ui/Button'
import { GameImage } from '../ui/GameImage'
import { Heading, Lead } from '../ui/Heading'
import { Panel } from '../ui/Panel'

type StepId = 'platforms' | 'moods' | 'session' | 'difficulty' | 'players' | 'turkish'

interface Step {
  id: StepId
  /** Maximum number of picks for multi-select steps. */
  multi?: number
  options: Array<{ value: string; label: string }>
}

function buildSteps(t: Messages, games: Game[]): Step[] {
  const hasTurkishData = games.some((g) => g.turkish)
  const steps: Step[] = [
    { id: 'platforms', multi: 5, options: PLATFORMS.map((p) => ({ value: p, label: t.wizard.platforms[p] })) },
    { id: 'moods', multi: 2, options: MOODS.map((m) => ({ value: m, label: t.wizard.moods[m] })) },
    { id: 'session', options: SESSIONS.map((s) => ({ value: s, label: t.wizard.sessions[s] })) },
    { id: 'difficulty', options: [1, 2, 3].map((d) => ({ value: String(d), label: t.wizard.difficulties[d] })) },
    { id: 'players', options: ['solo', 'group', 'any'].map((p) => ({ value: p, label: t.wizard.players[p] })) },
    { id: 'turkish', options: ['required', 'any'].map((v) => ({ value: v, label: t.wizard.turkish[v] })) }
  ]
  // Until any game has Turkish data, this question changes nothing, so it stays hidden.
  return steps.filter((s) => s.id !== 'turkish' || hasTurkishData)
}

const EMPTY: WizardAnswers = { platforms: [], moods: [], session: null, difficulty: null, players: null, turkish: null }

function selected(a: WizardAnswers, id: StepId): string[] {
  const v = a[id]
  if (Array.isArray(v)) return v
  return v === null ? [] : [String(v)]
}

function reasonText(t: Messages, r: MatchReason): string {
  switch (r.kind) {
    case 'moods':
      return t.wizard.reasons.moods(
        r.moods.map((m) => t.wizard.moods[m].toLocaleLowerCase(t.locale)).join(` ${t.wizard.and} `)
      )
    case 'session':
      return t.wizard.reasons.session[r.session]
    case 'difficulty':
      return t.wizard.reasons.difficulty(t.wizard.difficulties[r.difficulty])
    case 'group':
      return t.wizard.reasons.group
    case 'dub':
      return t.wizard.reasons.dub
  }
}

export function Wizard() {
  const t = useT()
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  const { games } = useContent() as Content
  const steps = useMemo(() => buildSteps(t, games), [t, games])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<WizardAnswers>(EMPTY)

  const done = index >= steps.length
  const rewarded = useRef(false)
  const step = steps[Math.min(index, steps.length - 1)]
  const picked = selected(answers, step.id)
  const results = useMemo(() => (done ? matchGames(games, answers) : []), [done, answers, games])
  const copy = t.wizard.steps[step.id]

  // Reaching the result screen: keep the answers in this browser for the member's own game suggestions
  // (every time), and ask for the wizard's XP (once per visit; the day counts once anyway).
  useEffect(() => {
    if (!done) return
    saveWizardPrefs(answers)
    if (rewarded.current) return
    rewarded.current = true
    void awardXp(t, 'wizard', dayRef())
    // Only the moment the result screen is reached matters, not later changes to the answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  const choose = (value: string) => {
    bleeps.click?.play()
    setAnswers((prev) => {
      if (step.multi) {
        const list = selected(prev, step.id)
        const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value].slice(-step.multi)
        return { ...prev, [step.id]: next }
      }
      const parsed = step.id === 'difficulty' ? (Number(value) as Difficulty) : value
      return { ...prev, [step.id]: prev[step.id] === parsed ? null : parsed }
    })
  }

  const restart = () => {
    setAnswers(EMPTY)
    setIndex(0)
  }

  return (
    <div className="container page">
      <Heading level={1}>{t.wizard.title}</Heading>
      <Lead>{t.wizard.lead(steps.length)}</Lead>

      {!done && (
        <Panel frame="kranox" className="wizard">
          <div className="progress" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.id} className={cx('progress__tick', i < index && 'is-done', i === index && 'is-current')} />
            ))}
          </div>
          <p className="wizard__count">{t.wizard.count(index + 1, steps.length)}</p>
          {/* Keyed by step so each question slides in fresh. */}
          <fieldset className="wizard__step" key={step.id}>
            <legend className="wizard__question">{copy.q}</legend>
            <p className="wizard__hint">{copy.hint}</p>
            <div className="options">
              {step.options.map((o) => {
                const on = picked.includes(o.value)
                return (
                  <button
                    key={o.value}
                    type="button"
                    className={cx('option', on && 'is-on')}
                    aria-pressed={on}
                    onClick={() => choose(o.value)}
                  >
                    {o.label}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="wizard__nav">
            <Button size="small" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
              {t.wizard.back}
            </Button>
            <Button size="small" tone="signal" onClick={() => setIndex((i) => i + 1)}>
              {index === steps.length - 1 ? t.wizard.show : picked.length ? t.wizard.next : t.wizard.skip}
            </Button>
          </div>
        </Panel>
      )}

      {done && results.length === 0 && (
        <Panel frame="corners" tone="amber" className="notice">
          <p className="notice__title">{t.wizard.noMatchTitle}</p>
          <p>{t.wizard.noMatch}</p>
          <Button size="small" onClick={() => setIndex(0)}>
            {t.wizard.changePlatforms}
          </Button>
        </Panel>
      )}

      {done && results.length > 0 && (
        <>
          <ol className="results">
            {results.map(({ game, score, reasons }) => (
              <Panel as="li" frame="nefrex" interactive key={game.id} className="result">
                <GameImage game={game} className="result__cover" noFeed={t.cover.noFeed} />
                <div className="result__text">
                  <div className="result__head">
                    <h2 className="result__title">{game.name}</h2>
                    <span className="result__score" title={t.wizard.fitTitle}>
                      {t.wizard.fit(score)}
                    </span>
                  </div>
                  <p className="result__meta">
                    {game.year && <span>{game.year}</span>}
                    <span>{game.genres.map((g) => t.genres[g] ?? g).join(', ')}</span>
                    <span>{game.platforms.map((p) => t.wizard.platforms[p]).join(', ')}</span>
                  </p>
                  <p className="result__why">{pick(game.why, locale)}</p>
                  {reasons.length > 0 && (
                    <ul className="result__reasons">
                      {reasons.map((r) => (
                        <li key={r.kind}>{reasonText(t, r)}</li>
                      ))}
                    </ul>
                  )}
                  <GameMarks gameId={game.id} name={game.name} />
                  {game.rawgSlug && (
                    <a className="result__link" href={`https://rawg.io/games/${game.rawgSlug}`} target="_blank" rel="noreferrer">
                      {t.wizard.onRawg}
                    </a>
                  )}
                </div>
              </Panel>
            ))}
          </ol>
          <div className="row-actions">
            <Button tone="signal" onClick={restart}>
              {t.wizard.again}
            </Button>
            <Button to="/forum/c/games">{t.wizard.askForum}</Button>
          </div>
        </>
      )}

      <p className="fineprint">
        {t.wizard.footnote(games.length)}{' '}
        <a href={site.rawgUrl} target="_blank" rel="noreferrer">
          RAWG
        </a>
        .
      </p>
    </div>
  )
}
