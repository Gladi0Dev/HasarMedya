// Development-only endpoint for E.V.A's AI answers, active during `npm run dev`.
// It does not exist in the built site (the live site uses the Supabase Edge
// Function supabase/functions/eva-chat, which shares eva-chat-core.mjs).
//
//   GET  /__eva/chat   → {"available": true|false}  (true when GROQ_API_KEY is set)
//   POST /__eva/chat   body {messages, locale, facts} → NDJSON stream
//
// The key is read from .env on the server (no VITE_ prefix, so Vite never
// sends it to the browser). Only same-origin requests carrying the
// X-Hasar-Eva header are accepted.

import tls from 'node:tls'
import { loadEnv } from 'vite'

import { chatLines, createLimiter, line, parseRequest } from '../supabase/functions/_shared/eva-chat-core.mjs'

const MAX_BODY = 64 * 1024

// Antivirus "HTTPS scanning" (seen: Kaspersky) re-signs api.groq.com with its own
// root, which Windows and the browser trust but Node doesn't, so some calls
// failed with SELF_SIGNED_CERT_IN_CHAIN. Trust the operating system's roots as
// well as Node's own; certificates are still verified. Node 23.10+/22.15+ only;
// older Node keeps its defaults (or set NODE_USE_SYSTEM_CA=1 / NODE_EXTRA_CA_CERTS).
function trustSystemRoots() {
  if (typeof tls.getCACertificates !== 'function' || typeof tls.setDefaultCACertificates !== 'function') return
  try {
    const roots = new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])
    tls.setDefaultCACertificates([...roots])
  } catch {
    // The system store couldn't be read: Node's own roots stay in place.
  }
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('too-large'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Settings from the environment (.env or real environment variables). */
export function evaEnv(env) {
  return {
    apiKey: (env.GROQ_API_KEY ?? '').trim(),
    baseUrl: (env.GROQ_BASE_URL ?? '').trim() || undefined,
    model: (env.GROQ_MODEL ?? '').trim() || undefined,
    // 'low' keeps answers quick; set GROQ_REASONING_EFFORT= (empty) to leave the field out if a model rejects it.
    effort: env.GROQ_REASONING_EFFORT === undefined ? 'low' : env.GROQ_REASONING_EFFORT.trim()
  }
}

/**
 * Handles one request. `config` comes from evaEnv(); `limiter` and `fetchImpl`
 * can be swapped in tests.
 */
export async function handleEvaChat(req, res, next, { config, limiter, fetchImpl, log }) {
  if (req.method !== 'GET' && req.method !== 'POST') return next()

  const origin = req.headers.origin
  const host = req.headers.host
  const sameOrigin = !origin || origin === `http://${host}` || origin === `https://${host}`
  if (!sameOrigin || req.headers['x-hasar-eva'] !== '1') return send(res, 403, { error: 'forbidden' })

  if (req.method === 'GET') return send(res, 200, { available: !!config.apiKey })

  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) return send(res, 415, { error: 'json-only' })
  // Counted before anything else so bad requests can't be used to hammer the server either.
  if (!limiter.take(req.socket?.remoteAddress ?? 'local')) return send(res, 429, { error: 'rate-limited' })
  if (!config.apiKey) return send(res, 503, { error: 'unavailable' })

  let raw
  try {
    raw = JSON.parse(await readBody(req))
  } catch (err) {
    return send(res, err.message === 'too-large' ? 413 : 400, { error: 'bad-request' })
  }
  const parsed = parseRequest(raw)
  if (parsed.error) return send(res, 400, { error: parsed.error })

  res.statusCode = 200
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  // The visitor closing the chat stops the call to Groq.
  const left = new AbortController()
  res.on('close', () => left.abort())
  try {
    for await (const l of chatLines({ request: parsed.request, ...config, fetchImpl, signal: left.signal, log })) {
      if (left.signal.aborted) break
      res.write(l)
    }
  } catch {
    if (!res.writableEnded) res.write(line({ error: 'upstream-error' }))
  }
  if (!res.writableEnded) res.end()
}

/** Vite plugin: adds /__eva/chat to the development server only. */
export function evaChat() {
  let config = evaEnv({})
  const limiter = createLimiter({ limit: 20, windowMs: 60_000 })
  return {
    name: 'hasar-eva-chat',
    apply: 'serve',
    configResolved(resolved) {
      // Server-side only: this object never goes into the client bundle.
      config = evaEnv(loadEnv(resolved.mode, resolved.root, ''))
    },
    configureServer(server) {
      trustSystemRoots()
      server.middlewares.use('/__eva/chat', (req, res, next) => {
        handleEvaChat(req, res, next, { config, limiter, log: (m) => server.config.logger.warn(`[${m}]`) }).catch((err) => {
          server.config.logger.error(`[eva-chat] ${err.name}`)
          if (!res.headersSent) send(res, 500, { error: 'failed' })
          else if (!res.writableEnded) res.end()
        })
      })
    }
  }
}
