import { useEffect, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { useContent } from '../content/store'
import { type Content, type TriviaCategory, type TriviaQuestion, pick } from '../content/types'
import { awardXp } from '../features/xp/hooks'
import { useI18n, useT } from '../i18n'
import { local } from '../lib/storage'
import { Button } from '../ui/Button'
import { Heading, Lead } from '../ui/Heading'
import { Panel } from '../ui/Panel'

/**
 * Today as YYYY-MM-DD, the `ref` of a trivia XP event, so a round counts once a day.
 * Demo: the browser's own day. Live: the server counts by its own day and ignores this value.
 */
function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const ROUND = 10
const SECONDS = 20

interface RoundQuestion extends TriviaQuestion {
  /** Option indexes in display order; index 0 is the right answer. */
  shuffled: number[]
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function buildRound(bank: TriviaQuestion[], category: TriviaCategory | 'all'): RoundQuestion[] {
  const pool = bank.filter((q) => category === 'all' || q.category === category)
  return shuffle(pool)
    .slice(0, ROUND)
    .map((q) => ({ ...q, shuffled: shuffle([0, 1, 2, 3]) }))
}

type Phase = 'setup' | 'question' | 'answer' | 'end'

export function Trivia() {
  const t = useT()
  const { locale } = useI18n()
  const { trivia: bank } = useContent() as Content
  const bleeps = useBleeps<SoundName>()
  const bleepsRef = useRef(bleeps)
  bleepsRef.current = bleeps

  const [category, setCategory] = useState<TriviaCategory | 'all'>('all')
  const [phase, setPhase] = useState<Phase>('setup')
  const [round, setRound] = useState<RoundQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [left, setLeft] = useState(SECONDS)
  const [score, setScore] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [best, setBest] = useState(() => local.get('trivia-best', 0))
  const [isRecord, setIsRecord] = useState(false)
  const questionRef = useRef<HTMLHeadingElement>(null)
  // Set when this round has been reported for XP; start() clears it.
  const awardedRef = useRef(false)

  const q = round[index]

  // Countdown runs only while a question is open.
  useEffect(() => {
    if (phase !== 'question') return
    if (left <= 0) {
      setPicked(null)
      setPhase('answer')
      bleepsRef.current.error?.play()
      return
    }
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [phase, left])

  useEffect(() => {
    if (phase === 'question') questionRef.current?.focus()
  }, [phase, index])

  const start = () => {
    setRound(buildRound(bank, category))
    setIndex(0)
    setScore(0)
    setCorrect(0)
    setPicked(null)
    setLeft(SECONDS)
    awardedRef.current = false
    setPhase('question')
  }

  const answer = (option: number) => {
    if (phase !== 'question') return
    setPicked(option)
    setPhase('answer')
    if (option === 0) {
      bleeps.info?.play()
      setCorrect((c) => c + 1)
      setScore((s) => s + 100 + left * 5)
    } else {
      bleeps.error?.play()
    }
  }

  const next = () => {
    if (index + 1 >= round.length) {
      const record = score > best
      setIsRecord(record)
      if (record) {
        setBest(score)
        local.set('trivia-best', score)
      }
      setPhase('end')
      // Runs in the click handler of the last "finish" button, which is disabled once the phase
      // leaves 'answer' (the button is replaced by the end panel), so a round reaches this line once.
      if (!awardedRef.current) {
        awardedRef.current = true
        void awardXp(t, 'trivia', today())
      }
      return
    }
    setIndex((i) => i + 1)
    setPicked(null)
    setLeft(SECONDS)
    setPhase('question')
  }

  const categories = ['all', 'games', 'voice', 'studio'] as const

  return (
    <div className="container page page--narrow">
      <Heading level={1}>{t.trivia.title}</Heading>
      <Lead>{t.trivia.lead}</Lead>

      {phase === 'setup' && (
        <Panel frame="kranox" className="trivia">
          <fieldset className="trivia__setup">
            <legend>{t.trivia.category}</legend>
            <div className="options options--row">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={cx('option', category === c && 'is-on')}
                  aria-pressed={category === c}
                  onClick={() => {
                    setCategory(c)
                    bleeps.click?.play()
                  }}
                >
                  {t.trivia.categories[c]}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="trivia__rules">{t.trivia.rules(ROUND, SECONDS)}</p>
          {best > 0 && <p className="trivia__best">{t.trivia.best(best)}</p>}
          <Button tone="signal" onClick={start}>
            {t.trivia.start}
          </Button>
        </Panel>
      )}

      {(phase === 'question' || phase === 'answer') && q && (
        <Panel frame="kranox" className="trivia">
          <div className="trivia__bar">
            <span>{t.trivia.count(index + 1, round.length)}</span>
            <span className="tabular">{t.trivia.points(score)}</span>
          </div>
          <div
            className={cx('timer', left <= 5 && 'is-low')}
            role="progressbar"
            aria-label={t.trivia.timeLeft}
            aria-valuemin={0}
            aria-valuemax={SECONDS}
            aria-valuenow={left}
          >
            <span style={{ transform: `scaleX(${left / SECONDS})` }} />
          </div>
          <div className="trivia__card" key={q.id}>
            <h2 className="trivia__question" tabIndex={-1} ref={questionRef}>
              {pick(q.question, locale)}
            </h2>
            <div className="answers">
              {q.shuffled.map((option) => {
                const isRight = option === 0
                const state =
                  phase === 'answer' ? (isRight ? 'is-right' : option === picked ? 'is-wrong' : 'is-faded') : undefined
                return (
                  <button
                    key={option}
                    type="button"
                    className={cx('option', 'answer', state)}
                    disabled={phase === 'answer'}
                    onClick={() => answer(option)}
                  >
                    {pick(q.options[option], locale)}
                  </button>
                )
              })}
            </div>
          </div>
          {phase === 'answer' && (
            <div className="trivia__feedback" role="status">
              <p className="trivia__verdict">
                {picked === 0 ? t.trivia.right : picked === null ? t.trivia.timeout : t.trivia.wrong}
              </p>
              <p>{pick(q.explanation, locale)}</p>
              <Button tone="signal" onClick={next}>
                {index + 1 >= round.length ? t.trivia.finish : t.trivia.next}
              </Button>
            </div>
          )}
        </Panel>
      )}

      {phase === 'end' && (
        <Panel frame="kranox" className="trivia trivia--end">
          <p className="trivia__final">{t.trivia.points(score)}</p>
          <p>
            {t.trivia.summary(correct, round.length)} {isRecord ? t.trivia.record : t.trivia.recordWas(best)}
          </p>
          <div className="row-actions">
            <Button tone="signal" onClick={start}>
              {t.trivia.again}
            </Button>
            <Button onClick={() => setPhase('setup')}>{t.trivia.change}</Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
