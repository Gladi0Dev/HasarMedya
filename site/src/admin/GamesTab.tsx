import { type FormEvent, useState } from 'react'

import { type Difficulty, type Game, MOODS, PLATFORMS, PLAYERS, SESSIONS } from '../content/types'
import { useT } from '../i18n'
import { Button } from '../ui/Button'
import { GameImage, steamCovers } from '../ui/GameImage'
import { Collection, type EditorProps } from './Collection'
import { useAdminSettings } from './settings'
import { Bilingual, Chips, Field, TextInput } from './fields'
import { BulkGames } from './BulkGames'
import { type RawgGame, backfillSteamIds, guessFields, rawgSteamAppId, searchRawg } from './rawg'
import { saveContent, useContent } from '../content/store'
import { showToast } from '../lib/toast'
import { saveErrorText } from './fields'

export function GamesTab() {
  const t = useT()
  const [bulk, setBulk] = useState(false)
  return (
    <Collection
      contentKey="games"
      toolbarExtra={
        <>
          <Button size="small" onClick={() => setBulk(true)}>
            {t.admin.bulk.open}
          </Button>
          <SteamBackfill />
        </>
      }
      aside={bulk ? <BulkGames onClose={() => setBulk(false)} /> : null}
      onEditStart={() => setBulk(false)}
      searchText={(g) => g.name}
      idFrom={(g) => g.name}
      renderRow={(g) => (
        <span className="row__game">
          <GameImage game={g} className="row__thumb" noFeed="" titleOverlay={false} />
          <span className="row__text">
            <span className="row__title">{g.name}</span>
            <span className="row__meta">
              {[g.year, g.moods.map((m) => t.wizard.moods[m]).join(', ')].filter(Boolean).join(' / ')}
            </span>
          </span>
        </span>
      )}
      create={(): Game => ({
        id: '',
        name: '',
        genres: [],
        platforms: [],
        moods: [],
        difficulty: 2,
        session: 'medium',
        players: 'solo',
        why: { en: '' }
      })}
      validate={(g, others) => {
        if (!g.name.trim()) return t.admin.required(t.admin.fields.name)
        const name = g.name.trim().toLocaleLowerCase()
        if (others.some((o) => o.name.trim().toLocaleLowerCase() === name)) return t.admin.duplicate(g.name.trim())
        if (g.moods.length === 0) return t.admin.required(t.admin.fields.moods)
        if (!g.why.en.trim()) return t.admin.required(`${t.admin.fields.why} (${t.admin.english})`)
        return null
      }}
      Editor={GameEditor}
    />
  )
}

/** Fills steamAppId for games that came from RAWG without one, then saves once. */
function SteamBackfill() {
  const t = useT()
  const s = t.admin.steamFill
  const { rawgKey } = useAdminSettings()
  const games = useContent()?.games ?? []
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    if (!rawgKey) {
      setError(t.admin.rawg.needKey)
      return
    }
    setError(null)
    setMessage(null)
    setProgress([0, 1])
    try {
      const r = await backfillSteamIds(rawgKey, games, { onProgress: (done, total) => setProgress([done, total]) })
      // A single save, so live mode writes one row and the history keeps the old version.
      if (r.filled > 0) await saveContent('games', r.games)
      setMessage(s.summary(r.filled, r.notOnSteam, r.failed, r.skipped))
      if (r.filled > 0) showToast(s.saved(r.filled))
    } catch (err) {
      setError(saveErrorText(t, err))
    }
    setProgress(null)
  }

  return (
    <>
      <Button size="small" onClick={() => void run()} disabled={progress !== null}>
        {progress ? s.working(progress[0], progress[1]) : s.button}
      </Button>
      {message && (
        <p className="afield__hint steam-fill__note" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="field__error steam-fill__note" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

function GameEditor({ value: g, onChange }: EditorProps<Game>) {
  const t = useT()
  const f = t.admin.fields
  const set = <K extends keyof Game>(key: K, v: Game[K]) => {
    const next = { ...g, [key]: v }
    if (v === undefined || v === '') delete next[key]
    onChange(next)
  }

  return (
    <div className="form-grid">
      <RawgLookup
        initial={g.name}
        onPick={(r, steamAppId) => {
          const next: Game = {
            ...g,
            // A new entry also gets RAWG's guess for the wizard fields; check them before saving.
            ...(g.moods.length === 0 ? guessFields(r) : {}),
            name: g.name || r.name,
            year: r.year ?? g.year,
            genres: r.genres.length ? r.genres : g.genres,
            platforms: r.platforms.length ? r.platforms : g.platforms,
            image: r.image ?? g.image,
            // Never replace a Steam id that is already there.
            steamAppId: g.steamAppId ?? steamAppId ?? undefined,
            rawgSlug: r.slug,
            metacritic: r.metacritic ?? g.metacritic
          }
          if (next.steamAppId === undefined) delete next.steamAppId
          onChange(next)
        }}
      />

      <div className="cover-field">
        <GameImage game={g.name ? g : { ...g, name: '?' }} className="cover-field__preview" noFeed={t.admin.coverMissing} />
        <div className="cover-field__inputs">
          <TextInput id="game-image" label={f.image} hint={f.imageHint} type="url" value={g.image ?? ''} onChange={(v) => set('image', v.trim() || undefined)} />
          <div className="inline-fields">
            <TextInput
              id="game-steam"
              label={f.steamAppId}
              hint={f.steamHint}
              type="number"
              value={g.steamAppId ? String(g.steamAppId) : ''}
              onChange={(v) => set('steamAppId', v ? Number(v) : undefined)}
            />
            <Button
              size="small"
              disabled={!g.steamAppId}
              onClick={() => g.steamAppId && set('image', steamCovers(g.steamAppId)[0])}
            >
              {t.admin.steamCover}
            </Button>
          </div>
        </div>
      </div>

      <div className="inline-fields">
        <TextInput id="game-name" label={f.name} value={g.name} onChange={(v) => set('name', v)} className="grow" />
        <TextInput id="game-year" label={f.year} type="number" value={g.year ? String(g.year) : ''} onChange={(v) => set('year', v ? Number(v) : undefined)} />
      </div>

      <Bilingual id="game-why" label={f.why} value={g.why} onChange={(v) => set('why', v)} multiline />

      <Chips legend={f.moods} options={MOODS.map((m) => ({ value: m, label: t.wizard.moods[m] }))} selected={g.moods} onChange={(v) => set('moods', v)} />
      <Chips legend={f.platforms} options={PLATFORMS.map((p) => ({ value: p, label: t.wizard.platforms[p] }))} selected={g.platforms} onChange={(v) => set('platforms', v)} />
      <Chips
        single
        legend={f.difficulty}
        options={([1, 2, 3] as Difficulty[]).map((d) => ({ value: d, label: t.wizard.difficulties[d] }))}
        selected={[g.difficulty]}
        onChange={([v]) => set('difficulty', v)}
      />
      <Chips single legend={f.session} options={SESSIONS.map((s) => ({ value: s, label: t.wizard.sessions[s] }))} selected={[g.session]} onChange={([v]) => set('session', v)} />
      <Chips single legend={f.players} options={PLAYERS.map((p) => ({ value: p, label: t.admin.players[p] }))} selected={[g.players]} onChange={([v]) => set('players', v)} />

      <Field id="game-turkish" label={f.turkish}>
        <select
          id="game-turkish"
          className="input"
          value={g.turkish ?? ''}
          onChange={(e) => set('turkish', (e.target.value || undefined) as Game['turkish'])}
        >
          <option value="">{t.admin.turkishSupport.unset}</option>
          {(['dub', 'subtitles', 'none'] as const).map((v) => (
            <option key={v} value={v}>
              {t.admin.turkishSupport[v]}
            </option>
          ))}
        </select>
      </Field>

      <TextInput
        id="game-genres"
        label={f.genres}
        hint={f.genresHint}
        value={g.genres.join(', ')}
        onChange={(v) => set('genres', v.split(',').map((x) => x.trim()).filter(Boolean))}
      />
      <div className="inline-fields">
        <TextInput id="game-rawg" label={f.rawgSlug} value={g.rawgSlug ?? ''} onChange={(v) => set('rawgSlug', v.trim() || undefined)} className="grow" />
        <TextInput
          id="game-meta"
          label={f.metacritic}
          type="number"
          value={g.metacritic ? String(g.metacritic) : ''}
          onChange={(v) => set('metacritic', v ? Number(v) : undefined)}
        />
      </div>
    </div>
  )
}

function RawgLookup({ initial, onPick }: { initial: string; onPick: (game: RawgGame, steamAppId: number | null) => void }) {
  const t = useT()
  const { rawgKey } = useAdminSettings()
  const [query, setQuery] = useState(initial)
  const [results, setResults] = useState<RawgGame[] | null>(null)
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle')

  const search = async (e: FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    setStatus('busy')
    try {
      setResults(await searchRawg(rawgKey, query.trim()))
      setStatus('idle')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <section className="lookup" aria-label={t.admin.rawg.title}>
      <p className="field__label">{t.admin.rawg.title}</p>
      {!rawgKey ? (
        <p className="afield__hint">{t.admin.rawg.needKey}</p>
      ) : (
        <>
          <form className="lookup__form" onSubmit={search}>
            <label className="sr-only" htmlFor="rawg-query">
              {t.admin.rawg.placeholder}
            </label>
            <input id="rawg-query" className="input" value={query} placeholder={t.admin.rawg.placeholder} onChange={(e) => setQuery(e.target.value)} />
            <Button size="small" type="submit" disabled={status === 'busy'}>
              {t.admin.rawg.search}
            </Button>
          </form>
          {status === 'failed' && <p className="field__error">{t.admin.rawg.failed}</p>}
          {results && results.length === 0 && <p className="afield__hint">{t.admin.rawg.none}</p>}
          {results && results.length > 0 && (
            <ul className="lookup__results">
              {results.map((r) => (
                <li key={r.slug}>
                  <button
                    type="button"
                    className="lookup__result"
                    onClick={async () => {
                      // The Steam id is a bonus: if RAWG's store list fails, the pick still works.
                      const steam = await rawgSteamAppId(rawgKey, r.id).catch(() => null)
                      onPick(r, steam)
                      setResults(null)
                    }}
                  >
                    {r.image ? <img src={r.image} alt="" loading="lazy" /> : <span className="lookup__noimg" />}
                    <span>
                      <span className="row__title">{r.name}</span>
                      <span className="row__meta">{[r.year, r.genres.join(', ')].filter(Boolean).join(' / ')}</span>
                    </span>
                    <span className="lookup__use">{t.admin.rawg.use}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
