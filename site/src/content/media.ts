import { supabase } from '../features/backend/supabase'
import { contentMode } from './store'

// Uploads for the admin panel: voice recordings and cover images.
// - live:   Supabase Storage, public "media" bucket (admins only may upload).
// - local:  public/media/<folder>/ on this computer, through the dev server.
// - static: no uploads; paste an address instead.

export type MediaFolder = 'voices' | 'works' | 'crew' | 'academy'
export type MediaKind = 'audio' | 'image'

const ALLOWED: Record<MediaKind, string[]> = {
  audio: ['audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac'],
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
}
export const MAX_BYTES: Record<MediaKind, number> = { audio: 10 * 1024 * 1024, image: 5 * 1024 * 1024 }

export const canUpload = contentMode !== 'static'

export class MediaError extends Error {
  constructor(public code: 'type' | 'size' | 'forbidden' | 'network' | 'read-only' | 'failed') {
    super(code)
  }
}

export function acceptFor(kind: MediaKind): string {
  // Extensions too: some systems list a .webm voice note as video.
  return kind === 'audio' ? 'audio/*,.mp3,.ogg,.oga,.opus,.webm,.wav,.m4a,.aac' : `${ALLOWED.image.join(',')},.jpg,.jpeg,.png,.webp,.gif`
}

function safeName(name: string): string {
  return (
    name
      .replace(/\.[^.]*$/, '')
      .toLowerCase()
      .replace(/ı/g, 'i')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'file'
  )
}

const EXT: Record<string, string> = {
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

// Browsers name the same formats differently (a .webm voice note is often "video/webm").
const ALIASES: Record<string, string> = {
  'audio/mp3': 'audio/mpeg',
  'audio/x-mp3': 'audio/mpeg',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/vnd.wave': 'audio/wav',
  'audio/wave': 'audio/wav',
  'video/webm': 'audio/webm',
  'video/ogg': 'audio/ogg',
  'image/jpg': 'image/jpeg'
}
const BY_EXTENSION: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif'
}

/** The file's type in the form the server expects, or '' if it isn't one we take. */
export function mediaType(file: File, kind: MediaKind): string {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const raw = file.type || BY_EXTENSION[ext] || ''
  const type = ALIASES[raw] ?? raw
  return ALLOWED[kind].includes(type) ? type : ''
}

/** Uploads a file and returns the address to store in the content. */
export async function uploadMedia(file: File, folder: MediaFolder, kind: MediaKind): Promise<string> {
  const type = mediaType(file, kind)
  if (!type) throw new MediaError('type')
  if (file.size > MAX_BYTES[kind]) throw new MediaError('size')
  if (contentMode === 'static') throw new MediaError('read-only')

  if (contentMode === 'live') {
    const path = `${folder}/${Date.now().toString(36)}-${safeName(file.name)}.${EXT[type]}`
    let result
    try {
      result = await supabase()
        .storage.from('media')
        .upload(path, await file.arrayBuffer(), { contentType: type, upsert: false, cacheControl: '31536000' })
    } catch {
      throw new MediaError('network')
    }
    if (result.error) {
      const status = Number((result.error as { statusCode?: string | number }).statusCode ?? 0)
      throw new MediaError(status === 403 || status === 401 || /row-level security|unauthorized/i.test(result.error.message) ? 'forbidden' : 'failed')
    }
    return supabase().storage.from('media').getPublicUrl(result.data.path).data.publicUrl
  }

  let res: Response
  try {
    res = await fetch(`/__media/${folder}/${encodeURIComponent(file.name)}`, {
      method: 'PUT',
      headers: { 'Content-Type': type, 'X-Hasar-Admin': '1' },
      body: file
    })
  } catch {
    throw new MediaError('network')
  }
  if (res.status === 404) throw new MediaError('read-only')
  if (!res.ok) throw new MediaError(res.status === 413 ? 'size' : res.status === 415 ? 'type' : 'failed')
  const data = (await res.json()) as { path: string }
  return data.path
}

