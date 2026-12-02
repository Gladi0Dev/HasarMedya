import { type FormEvent, type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animator, cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { loadContent, useContentState } from '../content/store'
import { type EvaContent, pick } from '../content/types'
import { type EvaVote, analyticsMode, logAnswer, logFeedback, logHandoff, newEventId } from '../features/eva/analytics'
import { type Doc, type Knowledge, type Reply, type ReplyLink, type ReplySource, answer, answerHybrid, buildKnowledge, search } from '../features/eva/brain'
import { type Generation, type LoadProgress, type ModelDevice, generate, loadModel, promptFor } from '../features/eva/llm'
import { PROFILE_KEY, buildMemberFacts } from '../features/eva/memberFacts'
import { RemoteError, askRemote, buildFacts, checkRemote, readAnswer, toTurns } from '../features/eva/remote'
import { DEFAULT_SEMANTIC_ID, type SemanticScorer, prepareSemantic } from '../features/eva/semantic'
import { GameMarks } from '../features/library/GameMarks'
import { useMemberSnapshot } from '../features/member/hooks'
import { nextLesson } from '../features/member/snapshot'
import { useI18n, useT } from '../i18n'
import { navigate } from '../lib/router'
import { local, session } from '../lib/storage'
import { type Playback, speak } from '../lib/voice'
import { Frame } from '../ui/Frame'
import '../features/recommend/recommend.css'

// E.V.A: the assistant in the bottom-right corner. Quick answers come from the
// site's own content (brain.ts). When a server with a Groq key is reachable,
// every question goes to a large language model grounded in that same content
// (remote.ts) and the quick answer is the fallback. Without it, visitors can
// switch to an open-source model that runs in their browser (llm.ts). Answers can be read
// aloud with the voice set in the admin panel (Admin → E.V.A).

interface Message {
  id: number
  from: 'user' | 'eva'
  text: string
  source?: ReplySource
  links?: ReplyLink[]
  suggestions?: string[]
  handoff?: boolean
  /** Still being written by the model. */
  pending?: boolean
  /** Small print under the text, e.g. why a quick answer was shown instead of the AI's. */
  note?: string
  /** Offer to reload the station data. */
  retry?: boolean
  /** Id of the logged answer; feedback and clicks refer to it. Only answers to questions have one. */
  eventId?: string
  /** The visitor's 👍/👎, once given. */
  vote?: EvaVote
  /** Games the answer names; each gets the want / played / not interested buttons. */
  games?: Array<{ id: string; name: string }>
  /** Ask whether the AI may use the member's profile summary; cleared once answered. */
  offer?: 'profile'
}

type Mode = 'quick' | 'model'
type ModelState =
  | { status: 'off' }
  | { status: 'loading'; progress: LoadProgress | null }
  | { status: 'ready'; device: ModelDevice }
  | { status: 'error' }
type SearchState = { status: 'off' } | { status: 'loading'; ratio: number | null } | { status: 'ready' } | { status: 'error' }

const DEFAULT_EVA: EvaContent = {
  name: 'E.V.A',
  greeting: { en: '' },
  fallback: { en: '' },
  voice: { enabled: true, pitch: 1.1, rate: 1 },
  model: { enabled: false, id: 'onnx-community/Qwen2.5-0.5B-Instruct' },
  semantic: { enabled: true, id: DEFAULT_SEMANTIC_ID },
  remote: { enabled: true }
}

const MODEL_SIZE = '0.5–0.8 GB'
const MODEL_TIMEOUT_MS = 45_000
let nextId = Date.now()

export function Eva() {
  const t = useT()
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  const contentState = useContentState()
  const content = contentState.content
  const eva = { ...DEFAULT_EVA, ...content?.eva }
  const name = eva.name || 'E.V.A'

  const [open, setOpen] = useState(false)
  // Once opened, the search model stays loaded when the chat is closed again.
  const [opened, setOpened] = useState(false)
  const [closing, setClosing] = useState(false)
  const [messages, setMessages] = useState<Message[]>(() => session.get<Message[]>('eva:log', []))
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [voiceOn, setVoiceOn] = useState(() => local.get('eva:voice', true))
  const [mode, setMode] = useState<Mode>('quick')
  const [model, setModel] = useState<ModelState>({ status: 'off' })
  const [smart, setSmart] = useState<SearchState>({ status: 'off' })
  // Whether the AI server answered the availability check; 'unknown' until the chat has been opened.
  const [remote, setRemote] = useState<'unknown' | 'yes' | 'no'>('unknown')
  // The visitor can keep their questions on this device by switching the AI off.
  const [aiChoice, setAiChoice] = useState(() => local.get('eva:ai', true))
  // The member's own choice to let AI answers use their profile summary. Off until they switch it on.
  const [profileOn, setProfileOn] = useState(() => local.get(PROFILE_KEY, false))
  // The Academy data is only read once the chat has been opened.
  const member = useMemberSnapshot(opened)

  const level = useRef<number | null>(null)
  const playback = useRef<Playback | null>(null)
  const generation = useRef<Generation | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  // The meaning search, once loaded; it belongs to one knowledge base (its vectors follow that order of entries).
  const scorer = useRef<{ knowledge: Knowledge; score: SemanticScorer } | null>(null)

  const knowledge = useMemo(() => {
    if (!content) return null
    try {
      return buildKnowledge(content, locale, t)
    } catch (err) {
      // A malformed content file (e.g. an old row in Supabase) must not silence her.
      console.error('E.V.A knowledge', err)
      return null
    }
  }, [content, locale, t])
  // A question asked before the station data arrived; answered as soon as it does.
  const waiting = useRef<string | null>(null)
  const greeting = pick(eva.greeting, locale) || t.eva.hello
  const modelOffered = eva.model.enabled && !!eva.model.id
  // Content saved before smart search existed has no `semantic` field.
  const smartOn = (eva.semantic?.enabled ?? true) && opened
  const smartId = eva.semantic?.id || DEFAULT_SEMANTIC_ID
  const remoteEnabled = eva.remote?.enabled ?? true
  const useAi = remote === 'yes' && aiChoice
  // The in-browser model is only offered when the AI server is not in use.
  const showModes = modelOffered && remote !== 'unknown' && !useAi

  // Ask the server once the chat opens (and again if the crew switches it on or off).
  const hasContent = !!content
  useEffect(() => {
    if (!opened || !hasContent) return
    let stale = false
    void checkRemote(remoteEnabled).then((ok) => {
      if (!stale) setRemote(ok ? 'yes' : 'no')
    })
    return () => {
      stale = true
    }
  }, [opened, remoteEnabled, hasContent])

  // Load the search model in the background once the chat opens; typing is never blocked, and until it is ready she answers by words only.
  useEffect(() => {
    scorer.current = null
    if (!smartOn || !knowledge) {
      setSmart({ status: 'off' })
      return
    }
    let stale = false
    setSmart({ status: 'loading', ratio: null })
    prepareSemantic(smartId, knowledge.docs, (p) => {
      if (!stale) setSmart({ status: 'loading', ratio: p.ratio })
    })
      .then((score) => {
        if (stale) return
        scorer.current = { knowledge, score }
        setSmart({ status: 'ready' })
      })
      .catch((err) => {
        console.error('E.V.A smart search', err)
        if (!stale) setSmart({ status: 'error' })
      })
    return () => {
      stale = true
    }
  }, [smartOn, smartId, knowledge])

  useEffect(() => {
    session.set('eva:log', messages.filter((m) => !m.pending))
  }, [messages])

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages, open])

  const stopVoice = useCallback(() => {
    playback.current?.stop()
    playback.current = null
  }, [])

  const say = useCallback(
    (text: string) => {
      // Her own mute button decides, not the interface-sounds switch: a visitor
      // who opened the chat and asked a question expects an answer they can hear.
      if (!eva.voice.enabled || !voiceOn) return
      stopVoice()
      // Bullets and links read badly aloud.
      const spoken = text.replace(/[•\n]+/g, '. ').replace(/\s+/g, ' ')
      playback.current = speak(spoken, locale, level, {
        pitch: eva.voice.pitch,
        rate: eva.voice.rate,
        voiceName: eva.voice.voices?.[locale as 'en' | 'tr']
      })
    },
    [eva.voice, voiceOn, locale, stopVoice]
  )

  const show = () => {
    setOpen(true)
    setOpened(true)
    setClosing(false)
    bleeps.open?.play()
  }

  const hide = useCallback(() => {
    stopVoice()
    setClosing(true)
    bleeps.close?.play()
    window.setTimeout(() => {
      setOpen(false)
      setClosing(false)
      launcherRef.current?.focus()
    }, 220)
  }, [bleeps, stopVoice])

  useEffect(() => {
    if (!open) return
    window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, hide])

  useEffect(() => () => {
    stopVoice()
    generation.current?.stop()
  }, [stopVoice])

  const push = (m: Omit<Message, 'id'>) => {
    const id = nextId++
    setMessages((list) => [...list, { ...m, id }])
    return id
  }

  const update = (id: number, patch: Partial<Message>) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  const startModel = async () => {
    setModel({ status: 'loading', progress: null })
    try {
      const loaded = await loadModel(eva.model.id, (progress) => setModel({ status: 'loading', progress }))
      setModel({ status: 'ready', device: loaded.device })
      bleeps.info?.play()
    } catch (err) {
      console.error('E.V.A model', err)
      setModel({ status: 'error' })
      bleeps.error?.play()
    }
  }

  /** The AI answers, grounded in the entries the search found; any failure shows the quick answer instead. */
  const askAi = async (q: string, quick: Reply, started: number, smartUsed: boolean, c: NonNullable<typeof content>, kb: Knowledge) => {
    // The conversation so far. The waiting path shows the question before answering it, so drop it from the history.
    const history = messages
      .filter((m) => !m.pending && !m.retry && m.text)
      .map((m) => ({ role: m.from === 'user' ? ('user' as const) : ('assistant' as const), content: m.text }))
    const tail = history[history.length - 1]
    if (tail?.role === 'user' && tail.content === q) history.pop()

    // Best entries first: the one the quick path chose, then the closest by words.
    const docs: Doc[] = []
    const add = (d: Doc) => {
      if (!docs.some((x) => x.id === d.id)) docs.push(d)
    }
    const chosen = quick.entry ? kb.docs.find((d) => d.id === quick.entry) : undefined
    if (chosen) add(chosen)
    for (const h of search(kb, q, 5)) add(h.doc)
    // A short follow-up ("and how long?") borrows the words of the previous question.
    const previous = [...history].reverse().find((h) => h.role === 'user')?.content
    if (docs.length < 5 && previous && q.split(/\s+/).length <= 4) for (const h of search(kb, `${previous} ${q}`, 5)) add(h.doc)
    const used = docs.slice(0, 5)
    const email = c.site.contactEmail
    const facts = buildFacts(used, {
      crewName: c.site.crewName || name,
      email,
      services: c.services.map((s) => pick(s.name, locale))
    })

    setBusy(true)
    const eventId = newEventId()
    const id = push({ from: 'eva', text: '', source: 'ai', pending: true, eventId })
    const log = (reply: Pick<Reply, 'source' | 'entry' | 'intent' | 'handoff'>) =>
      logAnswer({ id: eventId, question: q, locale, mode: 'ai', smart: smartUsed, reply, ms: performance.now() - started })
    // Only with the member's permission, and only the short whitelist in memberFacts.ts.
    const memberFacts = profileOn && member ? buildMemberFacts(member, locale) : undefined
    const run = askRemote({ turns: toTurns(history, q), locale, facts, member: memberFacts }, (raw) => update(id, { text: readAnswer(raw, used.length).text }))
    generation.current = run
    // A stream that stalls must not lock the chat (same limit as the browser model).
    let timedOut = false
    const timer = window.setTimeout(() => {
      timedOut = true
      run.stop()
    }, MODEL_TIMEOUT_MS)
    try {
      const a = readAnswer(await run.done, used.length)
      if (!a.text) throw new RemoteError('empty')
      const handoff = quick.intent === 'human' || a.crew
      const links: ReplyLink[] = []
      const addLink = (l?: ReplyLink) => {
        if (l && !links.some((x) => x.label === l.label && x.to === l.to && x.href === l.href)) links.push(l)
      }
      a.cited.forEach((n) => addLink(used[n - 1]?.link))
      // A topic intent ("our work") has a page worth showing even when the model cited nothing.
      if (!links.length && quick.intent && !handoff) quick.links?.filter((l) => l.to).forEach(addLink)
      if (handoff) {
        if (email) addLink({ label: t.eva.writeEmail, href: `mailto:${email}` })
        else quick.links?.forEach(addLink)
      }
      update(id, { text: a.text, pending: false, links: links.length ? links : undefined, handoff })
      log({ source: 'ai', entry: used[a.cited[0] - 1]?.id, intent: a.cited.length ? undefined : quick.intent, handoff })
      say(a.text)
    } catch (err) {
      const code = err instanceof RemoteError ? err.code : 'network'
      const partial = err instanceof RemoteError ? readAnswer(err.partial, used.length).text : ''
      if (code === 'stopped' && partial && !timedOut) {
        // The visitor pressed Stop: keep what was written.
        update(id, { text: partial, pending: false })
        log({ source: 'ai', handoff: false })
      } else {
        // Never leave the question unanswered: the quick answer, with a note unless the visitor stopped it.
        console.error('E.V.A AI', code)
        update(id, { ...quick, pending: false, note: code === 'stopped' && !timedOut ? undefined : t.eva.aiFallback })
        log(quick)
        say(quick.text)
      }
    } finally {
      window.clearTimeout(timer)
      generation.current = null
      setBusy(false)
    }
  }

  const ask = async (question: string, alreadyShown = false) => {
    const q = question.trim()
    if (!q || busy) return
    setDraft('')
    if (!alreadyShown) push({ from: 'user', text: q })

    // Never stay silent: say why she can't answer yet.
    if (!content || !knowledge) {
      if (contentState.status === 'error' || (content && !knowledge)) {
        push({ from: 'eva', text: t.eva.dataError, source: 'fallback', retry: true })
      } else {
        waiting.current = q
        push({ from: 'eva', text: t.eva.dataLoading, source: 'intent' })
      }
      return
    }

    const started = performance.now()
    let quick: Reply
    let smartUsed = false
    try {
      const ctx = { content, knowledge, locale, t, member }
      const smartSearch = scorer.current?.knowledge === knowledge ? scorer.current.score : null
      smartUsed = !!smartSearch
      if (smartSearch) {
        try {
          quick = await answerHybrid(q, ctx, smartSearch)
        } catch (err) {
          // Meaning search failed for this question: the word search still answers.
          console.error('E.V.A smart search', err)
          quick = answer(q, ctx)
        }
      } else {
        quick = answer(q, ctx)
      }
    } catch (err) {
      console.error('E.V.A answer', err)
      push({ from: 'eva', text: t.eva.answerError, source: 'fallback', handoff: true })
      return
    }

    // Answers about the member are built here from their own data and never go to the language model.
    if (useAi && !quick.personal) {
      await askAi(q, quick, started, smartUsed, content, knowledge)
      return
    }

    // Sure answers (and everything in quick mode) come straight from the site's content.
    // Questions the site knows nothing about ("what's the weather?") don't go to the
    // model either: a small model guesses, and a support assistant shouldn't.
    if (mode === 'quick' || model.status !== 'ready' || quick.confident || quick.source === 'fallback') {
      const eventId = newEventId()
      push({ from: 'eva', ...quick, eventId })
      logAnswer({ id: eventId, question: q, locale, mode, smart: smartUsed, reply: quick, ms: performance.now() - started })
      bleeps.type?.play()
      say(quick.text)
      // Once per visit: a personal answer was given locally, so offer to use the profile in AI answers too.
      if (quick.personal && member && !profileOn && remote === 'yes' && !session.get('eva:offered', false)) {
        session.set('eva:offered', true)
        push({ from: 'eva', text: t.evaMember.offer.text, source: 'intent', offer: 'profile' })
      }
      return
    }

    // Otherwise the model answers, grounded in the closest entries the search found.
    setBusy(true)
    const eventId = newEventId()
    const id = push({ from: 'eva', text: '', source: 'model', pending: true, eventId })
    const logModel = (reply: Pick<Reply, 'source' | 'entry' | 'intent' | 'handoff'>) =>
      logAnswer({ id: eventId, question: q, locale, mode, smart: smartUsed, reply, ms: performance.now() - started })
    try {
      const loaded = await loadModel(eva.model.id)
      const facts = search(knowledge, q, 3).map((h) => h.doc.answer)
      // Each question stands alone: a model this small copies earlier answers when it sees them.
      const gen = generate(
        loaded,
        promptFor({ name, language: t.eva.language, email: content.site.contactEmail, facts, question: q }),
        (text) => update(id, { text })
      )
      generation.current = gen
      // A model that hangs (driver trouble, a tab in the background) must not lock the chat.
      const timer = window.setTimeout(() => gen.stop(), MODEL_TIMEOUT_MS)
      const text = (await gen.done.finally(() => window.clearTimeout(timer))) || quick.text
      update(id, { text, pending: false, links: quick.links, handoff: quick.handoff })
      logModel({ ...quick, source: 'model' })
      say(text)
    } catch (err) {
      console.error('E.V.A model', err)
      update(id, { ...quick, pending: false })
      logModel(quick)
    } finally {
      generation.current = null
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!knowledge || !waiting.current) return
    const q = waiting.current
    waiting.current = null
    void ask(q, true)
    // Runs when the knowledge base becomes available.
  }, [knowledge])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void ask(draft)
  }

  /** The e-mail to the crew carries the visitor's questions up to this answer. */
  const handoffHref = (href: string, upTo: number) => {
    if (!href.startsWith('mailto:')) return href
    const asked = messages
      .filter((m) => m.from === 'user' && m.id < upTo)
      .slice(-3)
      .map((m) => `- ${m.text}`)
    const body = `${t.eva.handoffBody}\n\n${asked.join('\n')}`
    return `${href}?subject=${encodeURIComponent(t.eva.handoffSubject)}&body=${encodeURIComponent(body)}`
  }

  const vote = (m: Message, v: EvaVote) => {
    if (m.vote || !m.eventId) return
    update(m.id, { vote: v })
    logFeedback(m.eventId, v)
  }

  const followLink = (link: ReplyLink) => {
    if (link.to) {
      navigate(link.to)
      if (window.matchMedia('(max-width: 599px)').matches) hide()
    }
  }

  const answerOffer = (m: Message, yes: boolean) => {
    update(m.id, { offer: undefined })
    if (yes) {
      setProfileOn(true)
      local.set(PROFILE_KEY, true)
    }
    push({ from: 'eva', text: yes ? t.evaMember.offer.accepted : t.evaMember.offer.declined, source: 'intent' })
  }

  const reset = () => {
    generation.current?.stop()
    stopVoice()
    setMessages([])
  }

  const progressText =
    model.status === 'loading' && model.progress?.ratio != null ? `${Math.round(model.progress.ratio * 100)}%` : ''
  const lastEva = [...messages].reverse().find((m) => m.from === 'eva' && !m.pending)
  const starters = content?.faq?.slice(0, 3).map((f) => pick(f.question, locale)) ?? []
  const next = member ? nextLesson(member) : null
  const personalChips = member ? [t.evaMember.chips.recording, t.evaMember.chips.learn, t.evaMember.chips.games, t.evaMember.chips.lists] : []

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className={cx('eva-launcher', open && 'is-hidden')}
        onClick={show}
        aria-expanded={open}
        aria-controls="eva-panel"
        onMouseEnter={() => bleeps.hover?.play()}
      >
        <Animator root active combine>
          <Animator>
            <Frame kind="octagon" tone="phosphor" />
          </Animator>
        </Animator>
        <EvaOrb level={level} />
        <span className="eva-launcher__text">
          <span className="eva-launcher__name">{name}</span>
          <span className="eva-launcher__hint">{t.eva.ask(name)}</span>
        </span>
      </button>

      {open && (
        <section
          id="eva-panel"
          className={cx('eva', closing && 'is-closing')}
          role="dialog"
          aria-modal="false"
          aria-labelledby="eva-title"
        >
          <Animator root active={!closing} combine manager="stagger" duration={{ enter: 0.3, exit: 0.18, stagger: 0.05 }}>
            <Animator>
              <Frame kind="kranox" className="eva__frame" />
            </Animator>
          </Animator>

          <header className="eva__head">
            <EvaOrb level={level} />
            <div className="eva__id">
              <h2 id="eva-title" className="eva__name">
                {name}
              </h2>
              <p className="eva__subtitle">{t.eva.subtitle}</p>
            </div>
            <div className="eva__tools">
              {eva.voice.enabled && (
                <button
                  type="button"
                  className="icon-btn icon-btn--small"
                  aria-pressed={voiceOn}
                  title={voiceOn ? t.eva.voiceOn : t.eva.voiceOff}
                  onClick={() => {
                    if (voiceOn) stopVoice()
                    setVoiceOn(!voiceOn)
                    local.set('eva:voice', !voiceOn)
                  }}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M4 9v6h4l5 4V5L8 9H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    {voiceOn ? (
                      <path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    ) : (
                      <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    )}
                  </svg>
                  <span className="sr-only">{voiceOn ? t.eva.voiceOn : t.eva.voiceOff}</span>
                </button>
              )}
              <button type="button" className="icon-btn icon-btn--small" title={t.eva.clear} onClick={reset} disabled={messages.length === 0}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M5 12a7 7 0 1 0 2-5M5 4v4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="sr-only">{t.eva.clear}</span>
              </button>
              <button type="button" className="icon-btn icon-btn--small" title={t.eva.close} onClick={hide}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span className="sr-only">{t.eva.close}</span>
              </button>
            </div>
          </header>

          {remote === 'yes' && (
            <p className="eva__model-status is-ok">
              {aiChoice ? t.eva.aiOn : t.eva.aiOff}{' '}
              <button
                type="button"
                className="eva__linkbtn"
                onClick={() => {
                  generation.current?.stop()
                  setAiChoice(!aiChoice)
                  local.set('eva:ai', !aiChoice)
                }}
              >
                {aiChoice ? t.eva.aiSwitchOff : t.eva.aiSwitchOn}
              </button>
            </p>
          )}

          {showModes && (
            <div className="eva__modes" role="radiogroup" aria-label={t.eva.modeQuick + ' / ' + t.eva.modeModel}>
              {(['quick', 'model'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  className={cx('eva__mode', mode === m && 'is-on')}
                  onClick={() => setMode(m)}
                >
                  {m === 'quick' ? t.eva.modeQuick : t.eva.modeModel}
                </button>
              ))}
            </div>
          )}

          {showModes && mode === 'model' && model.status !== 'ready' && (
            <div className="eva__model">
              <p>{t.eva.modeHint.model}</p>
              {model.status === 'loading' ? (
                <>
                  <p className="eva__model-status" role="status">
                    {t.eva.modelLoading(progressText)}
                  </p>
                  <div className="eva__meter" aria-hidden="true">
                    <span style={{ transform: `scaleX(${model.progress?.ratio ?? 0.02})` }} />
                  </div>
                </>
              ) : (
                <>
                  {model.status === 'error' && (
                    <p className="eva__model-status is-error" role="alert">
                      {t.eva.modelFailed}
                    </p>
                  )}
                  <button type="button" className="eva__load" onClick={() => void startModel()}>
                    {t.eva.modelLoad(MODEL_SIZE)}
                  </button>
                  <p className="eva__note">{t.eva.modelLoadNote}</p>
                </>
              )}
            </div>
          )}
          {showModes && mode === 'model' && model.status === 'ready' && (
            <p className="eva__model-status is-ok">
              {t.eva.modelReady(model.device)}
              {model.device === 'wasm' && ` ${t.eva.modelSlow}`}
            </p>
          )}

          {smart.status !== 'off' && (
            <p className={cx('eva__model-status', smart.status === 'error' && 'is-error')} role="status">
              {smart.status === 'loading'
                ? t.eva.semanticLoading(smart.ratio != null ? `${Math.round(smart.ratio * 100)}%` : '')
                : smart.status === 'ready'
                  ? t.eva.semanticReady
                  : t.eva.semanticFailed}
            </p>
          )}

          <div ref={logRef} className="eva__log" role="log" aria-live="polite" aria-label={t.eva.log}>
            <div className="eva__msg eva__msg--eva">
              <p className="eva__text">{greeting}</p>
              {member && (
                <p className="eva__text">
                  {t.evaMember.greeting(member.name, member.level, t.xp.ranks[member.rank])}
                  {next ? ` ${t.evaMember.nextLesson(pick(next.lesson.title, locale))}` : ''}
                </p>
              )}
            </div>
            {messages.length === 0 && starters.length + personalChips.length > 0 && (
              <div className="eva__chips">
                {[...personalChips, ...starters].map((s) => (
                  <button key={s} type="button" className="eva__chip" onClick={() => void ask(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={cx('eva__msg', `eva__msg--${m.from}`, m.pending && 'is-pending')}>
                {m.from === 'eva' && m.source && <span className="eva__source">{t.eva.sourceLabel[m.source]}</span>}
                <p className="eva__text">{m.text || (m.pending ? t.eva.thinking : '')}</p>
                {m.note && <p className="eva__note">{m.note}</p>}
                {m.games && m.games.length > 0 && (
                  <div>
                    {m.games.map((g) => (
                      <div key={g.id} className="eva__game">
                        <span>{g.name}</span>
                        <GameMarks gameId={g.id} name={g.name} small />
                      </div>
                    ))}
                  </div>
                )}
                {m.offer && (
                  <div className="eva__links">
                    <button type="button" className="eva__chip" onClick={() => answerOffer(m, true)}>
                      {t.evaMember.offer.yes}
                    </button>
                    <button type="button" className="eva__chip" onClick={() => answerOffer(m, false)}>
                      {t.evaMember.offer.no}
                    </button>
                  </div>
                )}
                {m.retry && (
                  <div className="eva__links">
                    <button type="button" className="eva__chip" onClick={() => void loadContent()}>
                      {t.content.retry}
                    </button>
                  </div>
                )}
                {m.links && m.links.length > 0 && (
                  <div className="eva__links">
                    {m.links.map((l, i) =>
                      l.to ? (
                        <a key={`${i}:${l.to}`} className="eva__link" href={`#${l.to}`} onClick={() => followLink(l)}>
                          {l.label}
                        </a>
                      ) : (
                        <a
                          key={`${i}:${l.href ?? l.label}`}
                          className="eva__link"
                          href={m.handoff ? handoffHref(l.href!, m.id) : l.href}
                          target={l.href?.startsWith('mailto:') ? undefined : '_blank'}
                          rel="noreferrer"
                          onClick={() => {
                            if (m.eventId && l.href?.startsWith('mailto:')) logHandoff(m.eventId)
                          }}
                        >
                          {l.label}
                        </a>
                      )
                    )}
                  </div>
                )}
                {m.from === 'eva' && m.eventId && !m.pending && m.text && (
                  <div className="eva__rate" role="group" aria-label={t.eva.rate}>
                    {(['up', 'down'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={cx('eva__vote', m.vote === v && 'is-on')}
                        aria-pressed={m.vote === v}
                        disabled={!!m.vote}
                        title={v === 'up' ? t.eva.rateUp : t.eva.rateDown}
                        onClick={() => vote(m, v)}
                      >
                        <span aria-hidden="true">{v === 'up' ? '👍' : '👎'}</span>
                        <span className="sr-only">{v === 'up' ? t.eva.rateUp : t.eva.rateDown}</span>
                      </button>
                    ))}
                    {m.vote && (
                      <span className="eva__rated" role="status">
                        {t.eva.rated}
                      </span>
                    )}
                  </div>
                )}
                {m === lastEva && m.suggestions && m.suggestions.length > 0 && (
                  <div className="eva__chips">
                    {m.suggestions.map((s) => (
                      <button key={s} type="button" className="eva__chip" onClick={() => void ask(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {member && (
            <div className="eva__profile">
              <label>
                <input
                  type="checkbox"
                  checked={profileOn}
                  onChange={(e) => {
                    setProfileOn(e.target.checked)
                    local.set(PROFILE_KEY, e.target.checked)
                  }}
                />
                {t.evaMember.profile.label}
              </label>
              <p>{profileOn ? t.evaMember.profile.hintOn : t.evaMember.profile.hintOff}</p>
            </div>
          )}

          <form className="eva__form" onSubmit={submit}>
            <label htmlFor="eva-input" className="sr-only">
              {t.eva.placeholder}
            </label>
            <input
              ref={inputRef}
              id="eva-input"
              className="input eva__input"
              value={draft}
              maxLength={400}
              autoComplete="off"
              placeholder={t.eva.placeholder}
              onChange={(e) => setDraft(e.target.value)}
            />
            {busy ? (
              <button type="button" className="eva__send" onClick={() => generation.current?.stop()}>
                {t.eva.stop}
              </button>
            ) : (
              <button type="submit" className="eva__send" disabled={!draft.trim()}>
                {t.eva.send}
              </button>
            )}
          </form>
          {useAi && <p className="eva__privacy">{t.eva.aiPrivacy}</p>}
          {analyticsMode === 'live' && <p className="eva__privacy">{t.eva.privacyNote}</p>}
        </section>
      )}
    </>
  )
}

/** A small round "face" that pulses with E.V.A's voice. */
function EvaOrb({ level }: { level: MutableRefObject<number | null> }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    let idle = 0
    let shown = 0
    // Every frame while she speaks; a cheap check four times a second otherwise.
    const tick = () => {
      const target = level.current ?? 0
      shown += (target - shown) * 0.3
      if (shown < 0.005 && target === 0) {
        shown = 0
        ref.current?.style.setProperty('--eva-level', '0')
        idle = window.setTimeout(tick, 250)
        return
      }
      ref.current?.style.setProperty('--eva-level', shown.toFixed(3))
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(idle)
    }
  }, [level])
  return (
    <span ref={ref} className="eva-orb" aria-hidden="true">
      <span className="eva-orb__ring" />
      <span className="eva-orb__core" />
      <span className="eva-orb__bars">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}
