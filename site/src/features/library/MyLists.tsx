import { useState } from 'react'
import { cx } from '@arwes/react'

import { useContentState } from '../../content/store'
import { type Game, pick } from '../../content/types'
import { useI18n, useT } from '../../i18n'
import { useSession } from '../forum/hooks'
import { isFinished, isStarted } from '../member/snapshot'
import { useMemberSnapshot } from '../member/hooks'
import { Panel } from '../../ui/Panel'
import { useMarks } from './hooks'
import { idsWith } from './types'
import './library.css'

type Tab = 'want' | 'played' | 'courses' | 'taken'
const TABS: Tab[] = ['want', 'played', 'courses', 'taken']

/**
 * The member's lists: games to play, games played, courses of interest and the lessons taken (from the
 * Academy progress). "Not interested" games sit in a folded section so a mark can be undone.
 */
export function MyLists() {
  const t = useT()
  const L = t.library.lists
  const { locale } = useI18n()
  const me = useSession()
  const { marks, set } = useMarks()
  const snapshot = useMemberSnapshot()
  const games: Game[] = useContentState().content?.games ?? []
  const [tab, setTab] = useState<Tab>('want')

  if (!me) {
    return (
      <Panel frame="corners" as="section" className="mylists">
        <h2 className="rec__title">{L.title}</h2>
        <p className="rec__note">{L.signedOut}</p>
      </Panel>
    )
  }

  const gameById = new Map(games.map((g) => [g.id, g]))
  const courses = snapshot?.courses ?? []
  const gameRows = (status: 'want' | 'played' | 'not_interested') =>
    idsWith(marks, 'game', status)
      .map((id) => gameById.get(id))
      .filter((g): g is Game => !!g)
  const want = gameRows('want')
  const played = gameRows('played')
  const notInterested = gameRows('not_interested')
  const interested = idsWith(marks, 'course', 'interested')
    .map((id) => courses.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => !!c)
  const taken = courses.filter((c) => c.done > 0)
  const counts: Record<Tab, number> = { want: want.length, played: played.length, courses: interested.length, taken: taken.length }

  const gameRow = (g: Game, action: { label: string; run: () => void }) => (
    <li key={g.id} className="mylists__row">
      <span className="mylists__name">{g.name}</span>
      <span className="mylists__meta">{g.year ?? ''}</span>
      <span className="mylists__actions">
        {g.rawgSlug ? (
          <a className="marks__btn" href={`https://rawg.io/games/${g.rawgSlug}`} target="_blank" rel="noreferrer">
            {L.open}
          </a>
        ) : (
          <a className="marks__btn" href="#/wizard">
            {L.open}
          </a>
        )}
        <button type="button" className="marks__btn" onClick={action.run}>
          {action.label}
        </button>
      </span>
    </li>
  )

  return (
    <Panel frame="corners" as="section" className="mylists">
      <h2 className="rec__title">{L.title}</h2>
      <div className="mylists__tabs" role="tablist" aria-label={L.title}>
        {TABS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`mylists-tab-${k}`}
            aria-selected={tab === k}
            aria-controls="mylists-panel"
            className={cx('mylists__tab')}
            onClick={() => setTab(k)}
          >
            {L.tabs[k]}
            <span className="mylists__count">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div id="mylists-panel" role="tabpanel" aria-labelledby={`mylists-tab-${tab}`}>
        {tab !== 'taken' && counts[tab] === 0 && <p className="rec__note">{L.empty[tab]}</p>}
        {tab === 'taken' && counts.taken === 0 && <p className="rec__note">{snapshot?.academyReady === false ? L.loading : L.empty.taken}</p>}

        <ul className="mylists__list">
          {tab === 'want' && want.map((g) => gameRow(g, { label: L.remove, run: () => void set('game', g.id, null) }))}
          {tab === 'played' && played.map((g) => gameRow(g, { label: L.remove, run: () => void set('game', g.id, null) }))}
          {tab === 'courses' &&
            interested.map((c) => (
              <li key={c.id} className="mylists__row">
                <span className="mylists__name">{pick(c.title, locale)}</span>
                <span className="mylists__meta">{L.lessonsDone(c.done, c.total)}</span>
                <span className="mylists__actions">
                  <a className="marks__btn" href={`#/academy/course/${c.slug}`}>
                    {L.open}
                  </a>
                  <button type="button" className="marks__btn" onClick={() => void set('course', c.id, null)}>
                    {L.remove}
                  </button>
                </span>
              </li>
            ))}
          {tab === 'taken' &&
            taken.map((c) => (
              <li key={c.id} className="mylists__row">
                <span className="mylists__name">{pick(c.title, locale)}</span>
                <span className="mylists__meta">
                  {L.lessonsDone(c.done, c.total)} · {isFinished(c) ? L.finished : isStarted(c) ? L.started : ''}
                </span>
                <span className="mylists__actions">
                  <a className="marks__btn" href={`#/academy/course/${c.slug}`}>
                    {L.open}
                  </a>
                </span>
              </li>
            ))}
        </ul>
      </div>

      {notInterested.length > 0 && (
        <details className="mylists__fold">
          <summary>
            {L.notInterested.title} ({notInterested.length})
          </summary>
          <p className="mylists__hint">{L.notInterested.hint}</p>
          <ul className="mylists__list">{notInterested.map((g) => gameRow(g, { label: L.undo, run: () => void set('game', g.id, null) }))}</ul>
        </details>
      )}
    </Panel>
  )
}
