import { useMemo, useState } from 'react'

import { analyticsMode, loadEvents } from '../features/eva/analytics'
import { type EvaStats as Stats, computeStats } from '../features/eva/analyticsCore'
import { useLoad } from '../features/forum/hooks'
import { useT } from '../i18n'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'

// Admin → E.V.A → Statistics: what visitors asked and how E.V.A did, from the
// anonymous event log (src/features/eva/analytics.ts). "Add as FAQ" hands a
// question that went unanswered to the FAQ editor below.

const PERIODS = [7, 30] as const

const percent = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`)
const seconds = (ms: number | null) => (ms === null ? '–' : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`)

export function EvaStats({ onAddFaq }: { onAddFaq: (question: string, locale: string) => void }) {
  const t = useT()
  const s = t.admin.eva.stats
  const [days, setDays] = useState<number>(7)
  // The log is loaded for the chosen period; the numbers are computed from it.
  const { data, error, reload } = useLoad(() => loadEvents(days), `eva-stats-${days}`)
  const stats = useMemo(() => (data ? computeStats(data.rows, days) : null), [data, days])

  return (
    <Panel frame="kranox" className="editor editor--solo eva-stats">
      <div className="form-grid">
        <h3 className="eva-admin__group">{s.title}</h3>
        <p className="afield__hint">{s.intro}</p>
        {analyticsMode === 'local' && <p className="afield__hint">{s.localOnly}</p>}
        {analyticsMode === 'off' ? (
          <p className="empty">{s.off}</p>
        ) : (
          <>
            <div className="inline-fields eva-stats__period">
              <label htmlFor="eva-stats-period" className="field__label">
                {s.period}
              </label>
              <select id="eva-stats-period" className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {PERIODS.map((d) => (
                  <option key={d} value={d}>
                    {s.last(d)}
                  </option>
                ))}
              </select>
            </div>
            {error ? (
              <p className="status-line status-line--error" role="alert">
                {s.failed}{' '}
                <button type="button" className="text-button" onClick={reload}>
                  {s.retry}
                </button>
              </p>
            ) : !stats ? (
              <p className="loading" role="status">
                {s.loading}
              </p>
            ) : (
              <StatsBody stats={stats} truncated={!!data?.truncated} onAddFaq={onAddFaq} />
            )}
          </>
        )}
      </div>
    </Panel>
  )
}

function StatsBody({ stats, truncated, onAddFaq }: { stats: Stats; truncated: boolean; onAddFaq: (question: string, locale: string) => void }) {
  const s = useT().admin.eva.stats
  if (stats.total === 0 && stats.up + stats.down === 0) return <p className="empty">{s.empty}</p>

  const figures: Array<[string, string, string?]> = [
    [s.total, String(stats.total)],
    [s.deflection, percent(stats.deflection), s.deflectionHint],
    [s.fallback, percent(stats.fallbackRate), s.fallbackHint],
    [s.smart, percent(stats.smartRate)],
    [s.median, seconds(stats.medianMs)],
    [s.handoffClicks, String(stats.handoffClicks)],
    [s.up, String(stats.up)],
    [s.down, String(stats.down)],
    [s.ratio, percent(stats.upRatio)]
  ]

  return (
    <>
      {truncated && <p className="afield__hint">{s.truncated}</p>}
      <dl className="eva-stats__grid">
        {figures.map(([label, value, hint]) => (
          <div key={label} className="eva-stats__figure">
            <dt>{label}</dt>
            <dd>{value}</dd>
            {hint && <span className="eva-stats__hint">{hint}</span>}
          </div>
        ))}
      </dl>

      <h4 className="eva-stats__title">{s.unanswered}</h4>
      {stats.unanswered.length === 0 ? (
        <p className="empty">{s.unansweredEmpty}</p>
      ) : (
        <ol className="eva-stats__list">
          {stats.unanswered.map((u) => (
            <li key={u.question} className="eva-stats__item">
              <span className="eva-stats__text">{u.question}</span>
              <span className="eva-stats__count">{s.times(u.count)}</span>
              <Button size="small" onClick={() => onAddFaq(u.question, u.locale)}>
                {s.addFaq}
              </Button>
            </li>
          ))}
        </ol>
      )}

      <h4 className="eva-stats__title">{s.disliked}</h4>
      {stats.disliked.length === 0 ? (
        <p className="empty">{s.dislikedEmpty}</p>
      ) : (
        <ol className="eva-stats__list">
          {stats.disliked.map((d) => (
            <li key={d.key} className="eva-stats__item">
              <span className="eva-stats__text">
                {d.question}
                <span className="eva-stats__hint">{d.entry ?? s.noEntry}</span>
              </span>
              <span className="eva-stats__count">{s.dislikedMeta(d.down, d.up, d.asked)}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
