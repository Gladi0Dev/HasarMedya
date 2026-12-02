import type { Doc } from './brain'
import { loadLibrary } from './llm'

// Smart search: E.V.A's questions and the site's entries are turned into
// embeddings (lists of numbers where similar meanings sit close together), so
// "I lost my order" can find the delivery answer even though no word matches.
// The model runs in the visitor's browser like the chat model (llm.ts) and
// shares its library; nothing leaves the page. brain.ts decides how to mix this
// with the word search.
//
// Default model: multilingual-e5-small (Turkish and English), about 120 MB
// quantized. e5 wants a prefix on every text: "query: " on questions and
// "passage: " on the things being searched.

export const DEFAULT_SEMANTIC_ID = 'Xenova/multilingual-e5-small'

export interface SemanticProgress {
  /** 0–1 across all files, or null while sizes are unknown. */
  ratio: number | null
}

/** Cosine similarity of the question with every entry, in the order of `knowledge.docs`. */
export type SemanticScorer = (question: string) => Promise<number[]>

type Extractor = (texts: string | string[], options: { pooling: 'mean'; normalize: boolean }) => Promise<{
  dims: number[]
  data: Float32Array
}>

const extractors = new Map<string, Promise<Extractor>>()

/** Downloads (or reads from the browser cache) and starts the embedding model. Safe to call again; the load is shared. */
export function loadEmbedder(id: string, onProgress?: (p: SemanticProgress) => void): Promise<Extractor> {
  let loading = extractors.get(id)
  if (!loading) {
    loading = (async () => {
      const lib = await loadLibrary()
      const files = new Map<string, { loaded: number; total: number }>()
      // wasm on purpose: this model is small, and the graphics card is left to the chat model.
      const device = typeof window === 'undefined' ? 'cpu' : 'wasm'
      return (await lib.pipeline('feature-extraction', id, {
        device,
        dtype: 'q8',
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status !== 'progress' || !p.file) return
          files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
          let loaded = 0
          let total = 0
          for (const f of files.values()) {
            loaded += f.loaded
            total += f.total
          }
          onProgress?.({ ratio: total ? loaded / total : null })
        }
      })) as Extractor
    })()
    loading.catch(() => extractors.delete(id))
    extractors.set(id, loading)
  }
  return loading
}

/** What an entry is searched by: its title (with the crew's keywords) and its answer. */
export function passageOf(doc: Doc): string {
  const title = doc.keywords ? `${doc.title} (${doc.keywords})` : doc.title
  return `passage: ${title}. ${doc.answer}`
}

async function embed(extract: Extractor, texts: string[]): Promise<Float32Array[]> {
  const out: Float32Array[] = []
  // Small batches keep the wasm memory low.
  for (let i = 0; i < texts.length; i += 8) {
    const batch = texts.slice(i, i + 8)
    const result = await extract(batch, { pooling: 'mean', normalize: true })
    const size = result.dims[result.dims.length - 1]
    batch.forEach((_, j) => out.push(result.data.slice(j * size, (j + 1) * size)))
  }
  return out
}

/** A quick, non-cryptographic fingerprint (FNV-1a) of the texts that were embedded. */
function fingerprint(id: string, texts: string[]): string {
  let h = 0x811c9dc5
  for (const ch of `${id}\n${texts.join('\n')}`) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${id}:${texts.length}:${h.toString(16)}`
}

const DB = 'eva-semantic'
const STORE = 'vectors'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** Saved vectors for the same texts, if this browser kept them. Never throws. */
async function readSaved(key: string): Promise<Float32Array[] | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => resolve((req.result as Float32Array[] | undefined) ?? null)
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

async function writeSaved(key: string, vectors: Float32Array[]) {
  try {
    const db = await openDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite')
      // Only the newest set is worth keeping.
      tx.objectStore(STORE).clear()
      tx.objectStore(STORE).put(vectors, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // Private windows and blocked storage: the vectors are rebuilt next time.
  }
}

const indexes = new Map<string, Promise<Float32Array[]>>()

/** Embeds the entries once per content and language; the result is kept in memory (and in IndexedDB when allowed). */
export function indexDocs(id: string, docs: Doc[]): Promise<Float32Array[]> {
  const texts = docs.map(passageOf)
  const key = fingerprint(id, texts)
  let index = indexes.get(key)
  if (!index) {
    index = (async () => {
      const saved = typeof indexedDB === 'undefined' ? null : await readSaved(key)
      if (saved && saved.length === texts.length) return saved
      const vectors = await embed(await loadEmbedder(id), texts)
      if (typeof indexedDB !== 'undefined') void writeSaved(key, vectors)
      return vectors
    })()
    index.catch(() => indexes.delete(key))
    indexes.set(key, index)
  }
  return index
}

/** Ready-to-use scorer for the given entries. Loads the model and builds the index first. */
export async function prepareSemantic(id: string, docs: Doc[], onProgress?: (p: SemanticProgress) => void): Promise<SemanticScorer> {
  const extract = await loadEmbedder(id, onProgress)
  const vectors = await indexDocs(id, docs)
  const asked = new Map<string, Float32Array>()
  return async (question) => {
    const q = question.trim()
    let v = asked.get(q)
    if (!v) {
      v = (await embed(extract, [`query: ${q}`]))[0]
      asked.set(q, v)
    }
    // Both sides are normalized, so the dot product is the cosine.
    return vectors.map((d) => {
      let dot = 0
      for (let i = 0; i < d.length; i++) dot += d[i] * v![i]
      return dot
    })
  }
}
