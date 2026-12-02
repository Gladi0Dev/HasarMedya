// Supabase Edge Function (Deno): E.V.A's AI answers on the live site.
// Same contract as the dev middleware (scripts/eva-chat.mjs); the shared logic
// is in ../_shared/eva-chat-core.mjs. Not deployed by the site itself, see
// README → "E.V.A'ya yapay zekâ (Groq)".
//
// Secrets (supabase secrets set ...):
//   GROQ_API_KEY      required
//   ALLOWED_ORIGINS   required, comma separated site origins, e.g.
//                     https://kullanici.github.io,http://localhost:5173
//   GROQ_MODEL        optional, default openai/gpt-oss-120b
//
// Deploy with --no-verify-jwt: the new publishable keys are not JWTs, and the
// key is public anyway, so checking it would protect nothing. The protection
// is the origin list, validation, the per-IP limit and the spend cap on the
// Groq key.

// @ts-nocheck: Deno globals and a plain .mjs import; this folder is not part of the Vite/tsc build.
import { chatLines, createLimiter, parseRequest } from '../_shared/eva-chat-core.mjs'

const MAX_BODY = 64 * 1024
// Per isolate and in memory: a brake, not a guarantee (each instance counts for itself).
const limiter = createLimiter({ limit: 20, windowMs: 60_000 })

const allowed = () =>
  (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)

function json(status: number, payload: unknown, cors: Record<string, string>) {
  return new Response(JSON.stringify(payload), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? ''
  // Fail closed: with no ALLOWED_ORIGINS set, nobody gets in.
  const ok = allowed().includes(origin)
  const cors: Record<string, string> = ok
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info, x-hasar-eva',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin'
      }
    : { Vary: 'Origin' }

  if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: cors })
  if (!ok || req.headers.get('x-hasar-eva') !== '1') return json(403, { error: 'forbidden' }, cors)
  if (req.method !== 'POST') return json(405, { error: 'method' }, cors)
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return json(415, { error: 'json-only' }, cors)

  const ip = (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim()
  if (!limiter.take(ip)) return json(429, { error: 'rate-limited' }, cors)

  const apiKey = (Deno.env.get('GROQ_API_KEY') ?? '').trim()
  if (!apiKey) return json(503, { error: 'unavailable' }, cors)

  let raw: unknown
  try {
    const text = await req.text()
    if (text.length > MAX_BODY) return json(413, { error: 'bad-request' }, cors)
    raw = JSON.parse(text)
  } catch {
    return json(400, { error: 'bad-request' }, cors)
  }
  const parsed = parseRequest(raw)
  if (parsed.error) return json(400, { error: parsed.error }, cors)

  const lines = chatLines({
    request: parsed.request,
    apiKey,
    model: (Deno.env.get('GROQ_MODEL') ?? '').trim() || undefined,
    effort: Deno.env.get('GROQ_REASONING_EFFORT')?.trim() ?? 'low',
    signal: req.signal,
    log: (m: string) => console.warn(m)
  })
  const enc = new TextEncoder()
  const stream = new ReadableStream({
    async pull(controller) {
      const { value, done } = await lines.next()
      if (done) controller.close()
      else controller.enqueue(enc.encode(value))
    },
    cancel() {
      void lines.return()
    }
  })
  return new Response(stream, { headers: { ...cors, 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } })
})
