import { useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { saveContent, useContent } from '../content/store'
import type { Game } from '../content/types'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { saveErrorText, uniqueId } from './fields'
import { type ListLine, type RawgGame, bestMatch, guessFields, parseGameList, rawgBlurb, rawgSteamAppId, searchRawg } from './rawg'
import { useAdminSettings } from './settings'

type Status = 'waiting' | 'searching' | 'found' | 'duplicate' | 'missing' | 'failed'

interface Row {
  line: ListLine
  status: Status
  options: RawgGame[]
  match?: RawgGame
  why?: string
  /** From the pasted link, or RAWG's store list. */
  steamAppId?: number
  include: boolean
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

/** Turns a RAWG match into a game entry, with the guessed wizard fields. */
function toEntry(row: Row, taken: Set<string>): Game {
  const m = row.match!
  const id = uniqueId(m.name, taken)
  taken.add(id)
  const game: Game = {
    id,
    name: m.name,
    year: m.year,
    genres: m.genres,
    platforms: m.platforms,
    ...guessFields(m),
    why: { en: row.line.why ?? row.why ?? '' },
    image: m.image,
    rawgSlug: m.slug,
    metacritic: m.metacritic,
    steamAppId: row.line.steamAppId ?? row.steamAppId
  }
  for (const k of Object.keys(game) as Array<keyof Game>) if (game[k] === undefined) delete game[k]
  return game
}

/**
 * "Add many": paste a list of names or Steam links, the panel looks each one
 * up on RAWG, guesses the wizard fields, and adds everything in one save.
 */
export function BulkGames({ onClose }: { onClose: () => void }) {
  const t = useT()
  const b = t.admin.bulk
  const bleeps = useBleeps<SoundName>()
  const { rawgKey } = useAdminSettings()
  const existing = useContent()?.games ?? []
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState<'search' | 'save' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const update = (index: number, patch: Partial<Row>) =>
    setRows((prev) => prev && prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))

  const lookUp = async (line: ListLine): Promise<Omit<Row, 'line'>> => {
    if (!line.query) return { status: 'missing', options: [], include: false }
    const options = await searchRawg(rawgKey, line.query, 5)
    const match = bestMatch(line.query, options)
    if (!match) return { status: 'missing', options, include: false }
    if (existing.some((g) => sameName(g.name, match.name))) return { status: 'duplicate', options, match, include: false }
    const why = line.why ? undefined : await rawgBlurb(rawgKey, match.id).catch(() => '')
    const steamAppId = line.steamAppId ?? (await rawgSteamAppId(rawgKey, match.id).catch(() => null)) ?? undefined
    return { status: 'found', options, match, why, steamAppId, include: true }
  }

  const search = async () => {
    const lines = parseGameList(text)
    if (lines.length === 0) return
    setError(null)
    setBusy('search')
    const initial: Row[] = lines.map((line) => ({ line, status: 'waiting', options: [], include: false }))
    setRows(initial)

    // Three at a time keeps RAWG happy and the list moving.
    let next = 0
    const worker = async () => {
      while (next < lines.length) {
        const i = next++
        update(i, { status: 'searching' })
        try {
          update(i, await lookUp(lines[i]))
        } catch {
          update(i, { status: 'failed', include: false })
        }
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setBusy(null)
    bleeps.info?.play()
  }

  const choose = async (index: number, slug: string) => {
    const row = rows?.[index]
    const match = row?.options.find((o) => o.slug === slug)
    if (!row || !match) return
    const duplicate = existing.some((g) => sameName(g.name, match.name))
    update(index, { match, status: duplicate ? 'duplicate' : 'found', include: !duplicate, why: undefined, steamAppId: row.line.steamAppId })
    if (!row.line.steamAppId) update(index, { steamAppId: (await rawgSteamAppId(rawgKey, match.id).catch(() => null)) ?? undefined })
    if (!row.line.why) update(index, { why: await rawgBlurb(rawgKey, match.id).catch(() => '') })
  }

  const chosen = (rows ?? []).filter((r) => r.include && r.match)
  // The same game twice in one list counts once.
  const unique = chosen.filter((r, i) => chosen.findIndex((o) => o.match!.slug === r.match!.slug) === i)

  const add = async () => {
    if (!unique.length) return
    setBusy('save')
    const taken = new Set(existing.map((g) => g.id))
    const added = unique.map((r) => toEntry(r, taken))
    try {
      await saveContent('games', [...existing, ...added])
      showToast(b.added(added.length))
      bleeps.info?.play()
      onClose()
    } catch (err) {
      setError(saveErrorText(t, err))
      bleeps.error?.play()
    }
    setBusy(null)
  }

  return (
    <Panel frame="kranox" className="editor bulk">
      <div className="editor__head">
        <h2 className="editor__title">{b.title}</h2>
        <button type="button" className="icon-btn" title={t.admin.close} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span className="sr-only">{t.admin.close}</span>
        </button>
      </div>

      {!rawgKey ? (
        <p className="afield__hint">{t.admin.rawg.needKey}</p>
      ) : (
        <>
          <label className="field__label" htmlFor="bulk-list">
            {b.label}
          </label>
          <textarea
            id="bulk-list"
            className="input textarea"
            rows={7}
            value={text}
            placeholder={b.placeholder}
            onChange={(e) => setText(e.target.value)}
            aria-describedby="bulk-hint"
          />
          <p className="afield__hint" id="bulk-hint">
            {b.hint}
          </p>
          <div className="editor__actions">
            <Button tone="signal" onClick={() => void search()} disabled={busy !== null || !text.trim()}>
              {busy === 'search' ? b.searching : b.search}
            </Button>
          </div>
        </>
      )}

      {rows && (
        <>
          <p className="bulk__summary" role="status">
            {b.summary(
              rows.filter((r) => r.status === 'found').length,
              rows.filter((r) => r.status === 'duplicate').length,
              rows.filter((r) => r.status === 'missing' || r.status === 'failed').length
            )}
          </p>
          <ul className="bulk__rows">
            {rows.map((row, i) => (
              <li key={`${row.line.raw}-${i}`} className={cx('bulk-row', `is-${row.status}`)}>
                <input
                  type="checkbox"
                  className="bulk-row__check"
                  checked={row.include}
                  disabled={!row.match}
                  aria-label={b.include(row.match?.name ?? row.line.query)}
                  onChange={(e) => update(i, { include: e.target.checked })}
                />
                {row.match?.image ? (
                  <img className="bulk-row__thumb" src={row.match.image} alt="" loading="lazy" />
                ) : (
                  <span className="bulk-row__thumb" aria-hidden="true" />
                )}
                <span className="bulk-row__text">
                  <span className="row__title">
                    {row.match ? `${row.match.name}${row.match.year ? ` (${row.match.year})` : ''}` : row.line.query || row.line.raw}
                  </span>
                  <span className="row__meta">
                    {row.match
                      ? guessFields(row.match)
                          .moods.map((m) => t.wizard.moods[m])
                          .join(', ')
                      : row.line.raw}
                  </span>
                </span>
                <span className={cx('tag', `bulk-tag--${row.status}`)}>{b.status[row.status]}</span>
                {row.options.length > 1 && (
                  <select
                    className="input bulk-row__pick"
                    aria-label={b.other(row.line.query)}
                    value={row.match?.slug ?? ''}
                    onChange={(e) => void choose(i, e.target.value)}
                  >
                    {row.options.map((o) => (
                      <option key={o.slug} value={o.slug}>
                        {o.name}
                        {o.year ? ` (${o.year})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          <div className="editor__actions">
            <Button tone="signal" onClick={() => void add()} disabled={busy !== null || unique.length === 0}>
              {busy === 'save' ? t.admin.saving : b.add(unique.length)}
            </Button>
            <Button onClick={onClose}>{t.admin.cancel}</Button>
          </div>
          <p className="fineprint">{b.after}</p>
        </>
      )}
    </Panel>
  )
}
