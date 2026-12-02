import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { cx } from '@arwes/react'

import { type AudioMetrics, type Finding, assess, formatDb, measure, readSource, toFacts } from '../../features/academy/audio'
import { useContentState } from '../../content/store'
import { pick } from '../../content/types'
import { RemoteError, type RemoteFacts, type RemoteRun, askRemote, checkRemote, readAnswer, toTurns } from '../../features/eva/remote'
import { forumApi } from '../../features/forum/api'
import { saveLastCheck } from '../../features/member/lastCheck'
import { awardXp } from '../../features/xp/hooks'
import { dayRef } from '../../features/xp/types'
import type { PiiKind } from '../../features/forum/pii'
import { useI18n, useT } from '../../i18n'
import { Button } from '../../ui/Button'
import { Heading, Lead } from '../../ui/Heading'
import { Panel } from '../../ui/Panel'
import { Breadcrumbs, usePiiGuard } from '../forum/shared'
import { AcademyDemoNotice } from './shared'

// "Recording check": the student picks an audio file, it is decoded and
// measured here in the browser, and rules judge the recording technique.
//
// PRIVACY: the file, its samples, its name and anything derived from the
// waveform never touch the network, localStorage or IndexedDB. They live in
// memory until the student picks another file or leaves the page. Two things
// leave this page's memory:
//  - in the browser only: for a signed-in member, the summary numbers and the
//    rule findings of a finished check (never the file, its name or the note)
//    are kept under `hasar:last-check`, so E.V.A can read them back and say
//    "how was my recording" (features/member/lastCheck.ts);
//  - over the network: the E.V.A request, and only when the student presses
//    "Ask E.V.A": the summary numbers from toFacts() plus the student's own note
//    (personal data masked by toTurns). See the comment at send().

/** Larger files are refused before they are read. */
const MAX_BYTES = 60 * 1024 * 1024
const NOTE_MAX = 500
/** A stream that stalls must not leave the button busy (same limit as the chat). */
const ASK_TIMEOUT_MS = 45_000

type Phase = 'idle' | 'reading' | 'decoding' | 'measuring' | 'done' | 'error'
type ErrorKey = 'size' | 'type' | 'decode' | 'unsupported' | 'failed'
type Ask = { status: 'idle' } | { status: 'asking'; text: string } | { status: 'done'; text: string } | { status: 'unavailable' }

interface Result {
  metrics: AudioMetrics
  findings: Finding[]
}

class CheckError extends Error {
  constructor(public key: ErrorKey) {
    super(key)
  }
}

type AudioContextCtor = typeof AudioContext

/** Decodes and measures the file. The decoded samples never leave this function's scope except as numbers. */
async function analyze(file: File, onPhase: (p: Phase) => void, alive: () => boolean): Promise<Result> {
  if (file.size > MAX_BYTES) throw new CheckError('size')
  // An empty type happens with some systems; the decoder decides then.
  if (file.type && !/^(audio|video)\//.test(file.type)) throw new CheckError('type')
  const Ctor: AudioContextCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  if (!Ctor) throw new CheckError('unsupported')

  onPhase('reading')
  const data = await file.arrayBuffer()
  // decodeAudioData takes the buffer over, so the header is read first. Only format fields are used.
  const source = readSource(new Uint8Array(data.slice(0, 65536)))

  onPhase('decoding')
  const ctx = new Ctor()
  let decoded: AudioBuffer
  try {
    decoded = await ctx.decodeAudioData(data)
  } catch {
    throw new CheckError('decode')
  } finally {
    void ctx.close().catch(() => undefined)
  }
  if (!alive()) throw new CheckError('failed')

  onPhase('measuring')
  // Let the "measuring" state paint before the single pass over the samples.
  await new Promise((r) => setTimeout(r, 0))
  const channels: Float32Array[] = []
  for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c))
  const metrics = { ...measure(channels, decoded.sampleRate), source }
  return { metrics, findings: assess(metrics) }
}

export function AcademyCheck() {
  const t = useT()
  const c = t.academy.check
  const { locale } = useI18n()
  const content = useContentState().content

  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<ErrorKey | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [note, setNote] = useState('')
  const [ask, setAsk] = useState<Ask>({ status: 'idle' })
  const pii = usePiiGuard()

  // Identifies the current pick, so a slow decode of an earlier file cannot overwrite a newer one.
  const pickId = useRef(0)
  const askId = useRef(0)
  const run = useRef<RemoteRun | null>(null)
  const stoppedByVisitor = useRef(false)

  useEffect(
    () => () => {
      // Leaving the page: drop pending work and the open request.
      pickId.current = -1
      askId.current = -1
      run.current?.stop()
    },
    []
  )

  const busy = phase === 'reading' || phase === 'decoding' || phase === 'measuring'

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Reset so the same file can be picked again after a change.
    e.target.value = ''
    if (!file) return
    run.current?.stop()
    askId.current++
    const id = ++pickId.current
    setResult(null)
    setError(null)
    setAsk({ status: 'idle' })
    pii.reset()
    setPhase('reading')
    analyze(
      file,
      (p) => {
        if (pickId.current === id) setPhase(p)
      },
      () => pickId.current === id
    )
      .then((r) => {
        if (pickId.current !== id) return
        setResult(r)
        setPhase('done')
        // Keep only the numbers and findings (never the file, its name or the note) for this member's
        // own E.V.A answers and suggestions, and ask for the check's XP (once a day).
        saveLastCheck(forumApi.session()?.id, r.metrics, r.findings)
        void awardXp(t, 'check', dayRef())
      })
      .catch((err: unknown) => {
        if (pickId.current !== id) return
        setError(err instanceof CheckError ? err.key : 'failed')
        setPhase('error')
      })
  }

  /**
   * Sends the E.V.A request. What goes into it, and nothing else:
   *  - facts.site: the crew name, contact e-mail and service names from the public site content
   *  - facts.entries: three entries made by toFacts(): the measured numbers, the rule findings
   *    (ids and titles) and the fixed delivery criteria
   *  - messages: one user turn: the fixed question plus the student's own note, personal data masked
   *  - locale
   * Not in it: the file, its samples or name, and anything stored in the browser.
   */
  const send = async () => {
    if (!result) return
    const id = ++askId.current
    stoppedByVisitor.current = false
    setAsk({ status: 'asking', text: '' })

    const available = await checkRemote(content?.eva.remote?.enabled ?? true)
    if (askId.current !== id) return
    if (!available) {
      setAsk({ status: 'unavailable' })
      return
    }

    const entries = toFacts(result.metrics, result.findings, locale)
    const facts: RemoteFacts = {
      site: {
        crewName: content?.site.crewName ?? '',
        email: content?.site.contactEmail ?? '',
        services: content?.services.map((s) => pick(s.name, locale)) ?? []
      },
      entries
    }
    const trimmed = note.trim()
    const question = trimmed ? `${c.eva.question}\n${c.eva.noteIntro} ${trimmed}` : c.eva.question

    const r = askRemote({ turns: toTurns([], question), locale, facts }, (raw) => {
      if (askId.current === id) setAsk({ status: 'asking', text: readAnswer(raw, entries.length).text })
    })
    run.current = r
    let timedOut = false
    const timer = window.setTimeout(() => {
      timedOut = true
      r.stop()
    }, ASK_TIMEOUT_MS)
    try {
      const a = readAnswer(await r.done, entries.length)
      if (!a.text) throw new RemoteError('empty')
      if (askId.current === id) setAsk({ status: 'done', text: a.text })
    } catch (err) {
      if (askId.current !== id) return
      const partial = err instanceof RemoteError ? readAnswer(err.partial, entries.length).text : ''
      if (stoppedByVisitor.current && partial && !timedOut) setAsk({ status: 'done', text: partial })
      else if (stoppedByVisitor.current && !timedOut) setAsk({ status: 'idle' })
      else setAsk({ status: 'unavailable' })
    } finally {
      window.clearTimeout(timer)
      if (run.current === r) run.current = null
    }
  }

  const onAsk = () => {
    if (ask.status === 'asking') return
    if (pii.check(note)) void send()
  }

  const stop = () => {
    stoppedByVisitor.current = true
    run.current?.stop()
  }

  const nf = (digits: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 })
  const pct0 = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })

  const rows = (m: AudioMetrics): Array<[string, string]> => {
    const src = m.source
    const format = src?.format === 'wav' ? `WAV${src.bitDepth ? `, ${src.bitDepth}-bit` : ''}` : src ? c.notWav : c.unknown
    const rate =
      src?.format === 'wav' && src.sampleRate ? `${nf(0).format(src.sampleRate)} Hz` : c.decodedRate(nf(0).format(m.sampleRate))
    return [
      [c.measures.duration, c.seconds(nf(1).format(m.durationSec))],
      [c.measures.channels, String(m.channels)],
      [c.measures.sampleRate, rate],
      [c.measures.format, format],
      [c.measures.peak, formatDb(m.peakDb, locale)],
      [c.measures.rms, formatDb(m.rmsDb, locale)],
      [c.measures.clipping, c.clippingValue(pct.format(m.clippedRatio), m.longestClipRun)],
      [c.measures.noise, formatDb(m.noiseFloorDb, locale)],
      [c.measures.silence, pct0.format(m.silenceRatio)],
      [c.measures.dc, pct.format(m.dcOffset)]
    ]
  }

  const piiList = (kinds: PiiKind[]) => kinds.map((k) => t.forum.pii.kinds[k]).join(', ')

  return (
    <div className="container page page--narrow">
      <Breadcrumbs items={[{ to: '/academy', label: t.academy.title }, { label: c.crumb }]} />
      <Heading level={1}>{c.title}</Heading>
      <Lead>{c.lead}</Lead>
      <AcademyDemoNotice />

      <Panel frame="corners" className="acad-check">
        <p className="acad-check__privacy">{c.privacy}</p>
        <div className="field">
          <label htmlFor="check-file" className="field__label">
            {c.pick}
          </label>
          <input
            id="check-file"
            className="input acad-check__file"
            type="file"
            accept="audio/*"
            disabled={busy}
            aria-describedby="check-file-hint"
            onChange={onPick}
          />
          <p id="check-file-hint" className="afield__hint">
            {c.pickHint(MAX_BYTES)}
          </p>
        </div>

        {busy && (
          <p className="loading" role="status">
            {c.busy[phase as 'reading' | 'decoding' | 'measuring']}
          </p>
        )}
        {error && (
          <p className="field__error" role="alert">
            {error === 'size' ? c.errors.size(MAX_BYTES) : c.errors[error]}
          </p>
        )}
      </Panel>

      {result && (
        <>
          <Panel frame="corners" className="acad-check">
            <h2 className="side-title">{c.resultTitle}</h2>
            <table className="acad-table">
              <tbody>
                {rows(result.metrics).map(([name, value]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2 className="side-title">{c.findingsTitle}</h2>
            <ul className="acad-findings">
              {result.findings.map((f) => (
                <li key={f.id} className={cx('acad-finding', `is-${f.level}`)}>
                  <p className="acad-finding__head">
                    <span className="tag acad-finding__level">{c.level[f.level]}</span>
                    <strong>{c.findings[f.id].title}</strong>
                  </p>
                  <p className="acad-finding__fix">{c.findings[f.id].fix}</p>
                </li>
              ))}
            </ul>

            <div className="acad-check__scope">
              <h3 className="acad-check__scope-title">{c.scopeTitle}</h3>
              <p>{c.scope}</p>
              <p>{c.privacy}</p>
            </div>
          </Panel>

          <Panel frame="corners" tone="amber" className="acad-check">
            <h2 className="side-title">{c.eva.title}</h2>
            <p>{c.eva.intro}</p>
            <div className="field">
              <label htmlFor="check-note" className="field__label">
                {c.eva.noteLabel}
              </label>
              <textarea
                id="check-note"
                className="input textarea textarea--short"
                rows={3}
                value={note}
                maxLength={NOTE_MAX}
                aria-describedby="check-note-hint"
                onChange={(e) => {
                  setNote(e.target.value)
                  pii.dismiss()
                }}
              />
              <p id="check-note-hint" className="afield__hint">
                {c.eva.noteHint(NOTE_MAX)}
              </p>
            </div>

            {pii.warning && (
              <div className="pii" role="alert">
                <p className="pii__title">{c.eva.piiTitle}</p>
                <p className="pii__body">
                  {pii.warning.blocked ? c.eva.piiBlocked(piiList(pii.warning.kinds)) : c.eva.piiWarn(piiList(pii.warning.kinds))}
                </p>
                <div className="row-actions">
                  <Button size="small" onClick={pii.dismiss}>
                    {c.eva.edit}
                  </Button>
                  {!pii.warning.blocked && (
                    <Button
                      size="small"
                      tone="amber"
                      onClick={() => {
                        pii.approve(note)
                        void send()
                      }}
                    >
                      {c.eva.sendAnyway}
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="row-actions">
              {ask.status === 'asking' ? (
                <Button onClick={stop}>{c.eva.stop}</Button>
              ) : (
                <Button tone="signal" onClick={onAsk}>
                  {c.eva.ask}
                </Button>
              )}
            </div>

            <div role="status" className="acad-check__answer">
              {ask.status === 'asking' && <p className="loading">{c.eva.asking}</p>}
              {ask.status === 'unavailable' && <p className="fineprint acad-check__unavailable">{c.eva.unavailable}</p>}
            </div>
            {(ask.status === 'asking' || ask.status === 'done') && ask.text && (
              <div className="acad-check__reply">
                <h3 className="acad-check__scope-title">{c.eva.answerTitle}</h3>
                <p>{ask.text}</p>
                {ask.status === 'done' && <p className="acad-check__privacy">{c.eva.answerNote}</p>}
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}

