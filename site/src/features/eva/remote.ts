import { backend, backendEnabled } from '../backend/config'
import { redactPersonalData } from '../forum/pii'
import type { Doc } from './brain'
import type { RemoteMember } from './memberFacts'

// E.V.A's AI answers. The question, the last few turns and the knowledge
// entries the search found go to a small server that holds the Groq key
// (dev: scripts/eva-chat.mjs; live: the Supabase Edge Function eva-chat). The
// browser never sees the key or the system prompt. The answer comes back as
// NDJSON lines and is written into the chat as it arrives.
//
// Failure is expected and cheap: any error here makes the chat fall back to
// the quick answer (Eva.tsx), so nothing in this file may leave a question
// hanging.

export type RemoteCode =
  | 'timeout'
  | 'network'
  | 'unavailable'
  | 'forbidden'
  | 'rate-limited'
  | 'upstream-auth'
  | 'upstream-rate'
  | 'upstream-bad'
  | 'upstream-error'
  | 'bad-request'
  | 'facts-too-large'
  | 'empty'
  | 'stopped'

export class RemoteError extends Error {
  constructor(
    public code: RemoteCode,
    /** What had arrived before it failed or was stopped. */
    public partial = ''
  ) {
    super(code)
  }
}

export interface RemoteTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface RemoteFacts {
  site: { crewName: string; email: string; services: string[] }
  entries: Array<{ id: string; title: string; answer: string; link?: string }>
}

export interface RemoteAnswer {
  /** The answer without [1] markers. */
  text: string
  /** 1-based numbers of the facts the model cited, in order. */
  cited: number[]
  /** The model suggested writing to the crew. */
  crew: boolean
}

const HEADER = { 'X-Hasar-Eva': '1' }
const DEV_URL = '/__eva/chat'
/** No first chunk in this long → give up and answer from the quick path. */
export const FIRST_CHUNK_MS = 20_000
/** After a hard failure (server missing, bad key) don't try again for a while, so every question isn't delayed. */
const COOLDOWN_MS = 60_000
/** Only these mean the server is missing or misconfigured; transient errors don't block the next question. */
const COOLDOWN_CODES: RemoteCode[] = ['unavailable', 'forbidden', 'upstream-auth']
/** One automatic retry, and only for a failure before any text arrived. */
const RETRY_CODES: RemoteCode[] = ['network', 'upstream-error']
const RETRY_MS = 400
let downUntil = 0

interface Endpoint {
  url: string
  headers: Record<string, string>
}

const liveEndpoint = (): Endpoint => ({
  url: `${backend.url}/functions/v1/eva-chat`,
  headers: { ...HEADER, apikey: backend.key }
})
const devEndpoint = (): Endpoint => ({ url: DEV_URL, headers: HEADER })

let endpoint: Endpoint | null = null

/**
 * Whether AI answers can be used. In `npm run dev` the local server decides
 * (a key in .env); otherwise the live site uses the Edge Function whenever the
 * crew has not switched it off.
 */
export async function checkRemote(enabled: boolean): Promise<boolean> {
  endpoint = null
  if (!enabled) return false
  if (import.meta.env.DEV) {
    try {
      const res = await fetch(DEV_URL, { headers: HEADER, signal: AbortSignal.timeout(4000) })
      if (res.ok && ((await res.json()) as { available?: boolean }).available) {
        endpoint = devEndpoint()
        return true
      }
    } catch {
      // No dev server endpoint (or no key): the live function, if any, is next.
    }
  }
  if (backendEnabled) {
    endpoint = liveEndpoint()
    return true
  }
  return false
}

/** The knowledge entries, as the server wants them. */
export function buildFacts(docs: Doc[], site: RemoteFacts['site']): RemoteFacts {
  return {
    site,
    entries: docs.slice(0, 5).map((d) => ({
      id: d.id,
      title: d.title,
      answer: d.answer,
      link: d.link ? (d.link.to ?? d.link.href) : undefined
    }))
  }
}

/** Personal data (e-mail, phone, ID, IBAN, card numbers) never leaves the browser. */
export function toTurns(history: RemoteTurn[], question: string): RemoteTurn[] {
  return [...history.slice(-6), { role: 'user' as const, content: question }]
    .map((t) => ({ role: t.role, content: redactPersonalData(t.content).slice(0, 2000) }))
    .filter((t) => t.content.trim())
}

/**
 * Takes the [1] markers and [crew] token out of the text. Works on a partial
 * answer too: a marker that is only half written ("[" or "[1") stays hidden
 * until it completes.
 */
export function readAnswer(raw: string, factCount: number): RemoteAnswer {
  const cited: number[] = []
  let crew = false
  const text = raw
    .replace(/\s*\[crew\]/gi, () => {
      crew = true
      return ''
    })
    .replace(/\s*\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g, (_, list: string) => {
      for (const n of list.split(/[,;]/).map((x) => Number(x))) {
        if (n >= 1 && n <= factCount && !cited.includes(n)) cited.push(n)
      }
      return ''
    })
    // An unfinished marker at the very end.
    .replace(/\s*\[(?:\d{0,2}(?:\s*[,;]\s*\d{0,2})*|c(?:r(?:e(?:w)?)?)?)$/i, '')
    .trim()
  return { text, cited, crew }
}

export interface RemoteRun {
  /** Resolves with the raw text; rejects with a RemoteError. */
  done: Promise<string>
  stop: () => void
}

/** Starts an AI answer. `onText` gets the whole raw answer so far. */
export function askRemote(
  /** `member` only with the member's permission (hasar:eva-profile); see memberFacts.ts for what it holds. */
  input: { turns: RemoteTurn[]; locale: string; facts: RemoteFacts; member?: RemoteMember },
  onText: (raw: string) => void
): RemoteRun {
  const ctl = new AbortController()
  let stopped = false
  let text = ''

  const done = (async () => {
    const ep = endpoint
    if (!ep) throw new RemoteError('unavailable')
    if (Date.now() < downUntil) throw new RemoteError('unavailable')
    // Only the first chunk is timed here; the whole answer has Eva.tsx's own limit.
    // The timer covers the retry wait too.
    let timedOut = false
    let firstTimer: ReturnType<typeof setTimeout> | undefined = setTimeout(() => {
      timedOut = true
      ctl.abort()
    }, FIRST_CHUNK_MS)
    const clearFirst = () => {
      if (firstTimer) clearTimeout(firstTimer)
      firstTimer = undefined
    }

    // One request + stream read. Always throws a RemoteError on failure.
    const attempt = async (): Promise<string> => {
      let res: Response
      try {
        res = await fetch(ep.url, {
          method: 'POST',
          headers: { ...ep.headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: input.turns, locale: input.locale === 'tr' ? 'tr' : 'en', facts: input.facts, ...(input.member ? { member: input.member } : {}) }),
          signal: ctl.signal
        })
      } catch {
        throw new RemoteError(stopped ? 'stopped' : timedOut ? 'timeout' : 'network', text)
      }
      if (!res.ok || !res.body) {
        // A missing function (404) is "unavailable"; the server's own code is used when it sent one.
        let code: RemoteCode = res.status === 404 ? 'unavailable' : res.status === 403 ? 'forbidden' : res.status === 429 ? 'rate-limited' : 'upstream-error'
        try {
          const body = (await res.json()) as { error?: string }
          if (body.error) code = body.error as RemoteCode
        } catch {
          // Not JSON: keep the status-based code.
        }
        throw new RemoteError(code, text)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      try {
        for (;;) {
          const { value, done: finished } = await reader.read()
          if (finished) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const l of lines) {
            if (!l.trim()) continue
            let msg: { t?: string; text?: string; done?: boolean; error?: string }
            try {
              msg = JSON.parse(l)
            } catch {
              continue
            }
            if (msg.error) throw new RemoteError(msg.error as RemoteCode, text)
            if (msg.t === 'chunk' && typeof msg.text === 'string') {
              clearFirst()
              text += msg.text
              onText(text)
            }
            if (msg.done) return text
          }
        }
      } catch (e) {
        if (e instanceof RemoteError) throw e
        throw new RemoteError(stopped ? 'stopped' : timedOut ? 'timeout' : 'network', text)
      }
      // The stream ended without {"done"}: usable only if something arrived.
      if (!text) throw new RemoteError('empty', text)
      return text
    }

    // Retries once, only when nothing has arrived yet and the visitor did not stop it.
    const run = async (): Promise<string> => {
      try {
        return await attempt()
      } catch (e) {
        const err = e instanceof RemoteError ? e : new RemoteError('network', text)
        if (!RETRY_CODES.includes(err.code) || text || stopped || timedOut || ctl.signal.aborted) throw err
        await new Promise((r) => setTimeout(r, RETRY_MS))
        if (stopped) throw new RemoteError('stopped', text)
        if (timedOut) throw new RemoteError('timeout', text)
        return attempt()
      }
    }

    try {
      return await run()
    } catch (e) {
      const err = e instanceof RemoteError ? e : new RemoteError('network', text)
      if (COOLDOWN_CODES.includes(err.code)) downUntil = Date.now() + COOLDOWN_MS
      throw err
    } finally {
      clearFirst()
    }
  })()

  return {
    done,
    stop: () => {
      stopped = true
      ctl.abort()
    }
  }
}
