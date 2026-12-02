// Development-only endpoints that let the admin panel save content straight
// into public/content/*.json (and uploads into public/media/) while
// `npm run dev` is running, when Supabase is not connected. They do not exist
// in the built site.
//
//   PUT /__content/<key>            body: the whole file as JSON
//   PUT /__media/<folder>/<name>    body: the file (audio or image)
//
// Only same-origin requests carrying the X-Hasar-Admin header are accepted,
// so another website open in the browser cannot write to your files.

import fs from 'node:fs/promises'
import path from 'node:path'

const LISTS = ['games', 'trivia', 'crew', 'services', 'works', 'voices', 'faq']
const KEYS = [...LISTS, 'site', 'eva']
const MAX_BYTES = 5 * 1024 * 1024

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BYTES) {
        reject(new Error('too-large'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Checks the shape well enough to keep a broken save from breaking the site. */
function validate(key, value) {
  if (key === 'site' || key === 'eva') return value !== null && typeof value === 'object' && !Array.isArray(value)
  return Array.isArray(value) && value.every((item) => item && typeof item === 'object' && typeof item.id === 'string' && item.id !== '')
}

/**
 * Handles one request. `url` is the path after /__content (e.g. "/games").
 * Calls `next()` for anything that isn't a content save.
 */
export async function handleContentWrite(req, res, next, { root, url = req.url }) {
  if (req.method !== 'PUT') return next()

  const key = decodeURIComponent((url ?? '').replace(/^\/+/, '').split('?')[0])
  if (!KEYS.includes(key)) return send(res, 404, { error: 'unknown-file' })

  const origin = req.headers.origin
  const host = req.headers.host
  const sameOrigin = !origin || origin === `http://${host}` || origin === `https://${host}`
  if (!sameOrigin || req.headers['x-hasar-admin'] !== '1') return send(res, 403, { error: 'forbidden' })
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
    return send(res, 415, { error: 'json-only' })
  }

  let value
  try {
    value = JSON.parse(await readBody(req))
  } catch (err) {
    return send(res, err.message === 'too-large' ? 413 : 400, { error: 'bad-json' })
  }
  if (!validate(key, value)) return send(res, 422, { error: 'bad-shape' })

  const file = path.join(root, 'public', 'content', `${key}.json`)
  const tmp = `${file}.${process.pid}.tmp`
  // Write to a temporary file first so a crash never leaves half a file behind.
  await fs.writeFile(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  await fs.rename(tmp, file)
  return send(res, 200, { ok: true, file: path.relative(root, file) })
}

const MEDIA_FOLDERS = ['voices', 'works', 'crew', 'academy']
const MEDIA_TYPES = {
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
}
const MAX_MEDIA_BYTES = 15 * 1024 * 1024

function readBytes(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('too-large'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/**
 * Saves an uploaded file into public/media/<folder>/. `url` is the path after
 * /__media (e.g. "/voices/line.mp3"). Answers with the address to store.
 */
export async function handleMediaWrite(req, res, next, { root, url = req.url }) {
  if (req.method !== 'PUT') return next()

  const [folder, rawName] = decodeURIComponent((url ?? '').split('?')[0]).replace(/^\/+/, '').split('/')
  if (!MEDIA_FOLDERS.includes(folder) || !rawName) return send(res, 404, { error: 'unknown-folder' })

  const origin = req.headers.origin
  const host = req.headers.host
  const sameOrigin = !origin || origin === `http://${host}` || origin === `https://${host}`
  if (!sameOrigin || req.headers['x-hasar-admin'] !== '1') return send(res, 403, { error: 'forbidden' })

  const type = String(req.headers['content-type'] ?? '').split(';')[0].trim()
  const ext = MEDIA_TYPES[type]
  if (!ext) return send(res, 415, { error: 'type-not-allowed' })

  let bytes
  try {
    bytes = await readBytes(req, MAX_MEDIA_BYTES)
  } catch {
    return send(res, 413, { error: 'too-large' })
  }
  if (bytes.length === 0) return send(res, 400, { error: 'empty' })

  // Only safe characters; the extension follows the file type, not the name.
  const base =
    rawName
      .replace(/\.[^.]*$/, '')
      .toLowerCase()
      .replace(/ı/g, 'i')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'file'
  const name = `${Date.now().toString(36)}-${base}.${ext}`
  const dir = path.join(root, 'public', 'media', folder)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, name), bytes)
  return send(res, 200, { ok: true, path: `media/${folder}/${name}` })
}

/** Vite plugin: adds the endpoints to the development server only. */
export function contentWriter() {
  let root = process.cwd()
  return {
    name: 'hasar-content-writer',
    apply: 'serve',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use('/__content', (req, res, next) => {
        handleContentWrite(req, res, next, { root }).catch((err) => {
          server.config.logger.error(`[content] ${err.message}`)
          send(res, 500, { error: 'write-failed' })
        })
      })
      server.middlewares.use('/__media', (req, res, next) => {
        handleMediaWrite(req, res, next, { root }).catch((err) => {
          server.config.logger.error(`[media] ${err.message}`)
          send(res, 500, { error: 'write-failed' })
        })
      })
    }
  }
}
