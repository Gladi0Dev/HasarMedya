// The optional language model. It runs entirely in the visitor's browser with
// transformers.js (ONNX Runtime on WebGPU, or WebAssembly when WebGPU is
// missing), so questions never leave the page. The library is loaded from a
// CDN only when the visitor asks for the model, and the weights come from
// Hugging Face and stay in the browser's cache after the first download.
//
// Default model: Qwen2.5-0.5B-Instruct (Apache 2.0), about 790 MB on WebGPU
// and 510 MB on WebAssembly. Any chat model with ONNX weights in the
// onnx-community format can be set from the admin panel.

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.0/+esm'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface LoadProgress {
  /** 0–1 across all files, or null while sizes are unknown. */
  ratio: number | null
  loadedBytes: number
}

export type ModelDevice = 'webgpu' | 'wasm'

/* Just the parts of transformers.js used here. */
interface Streamer {
  new (tokenizer: unknown, options: { skip_prompt: boolean; skip_special_tokens?: boolean; callback_function: (text: string) => void }): unknown
}
interface Stopper {
  new (): { interrupt: () => void; reset: () => void }
}
type Generator = ((messages: ChatMessage[], options: Record<string, unknown>) => Promise<Array<{ generated_text: ChatMessage[] }>>) & {
  tokenizer: unknown
}
export interface Library {
  pipeline: (task: string, model: string, options: Record<string, unknown>) => Promise<unknown>
  TextStreamer: Streamer
  InterruptableStoppingCriteria: Stopper
}

interface Loaded {
  id: string
  device: ModelDevice
  lib: Library
  generator: Generator
}

let library: Promise<Library> | null = null
let importLibrary = (): Promise<Library> => import(/* @vite-ignore */ LIBRARY) as Promise<Library>

/** Swaps how the library is imported (tests run in Node, where the CDN address doesn't load). */
export function setLibraryLoader(load: () => Promise<Library>) {
  importLibrary = load
  library = null
}

/** transformers.js, imported once and shared by the chat model and the search model. */
export function loadLibrary(): Promise<Library> {
  if (!library) {
    library = importLibrary()
    library.catch(() => {
      library = null
    })
  }
  return library
}

let loading: Promise<Loaded> | null = null
let loadingId = ''

/** True when this browser can run models on the graphics card. */
export async function hasWebGpu(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu
    return !!gpu && !!(await gpu.requestAdapter())
  } catch {
    return false
  }
}

/** Downloads (or reads from cache) and starts the model. Safe to call again; the same load is shared. */
export function loadModel(id: string, onProgress?: (p: LoadProgress) => void): Promise<Loaded> {
  if (loading && loadingId === id) return loading
  loadingId = id
  loading = (async () => {
    const lib = await loadLibrary()
    const device: ModelDevice = (await hasWebGpu()) ? 'webgpu' : 'wasm'
    const files = new Map<string, { loaded: number; total: number }>()
    const generator = (await lib.pipeline('text-generation', id, {
      device,
      // q4f16 is smaller (~480 MB) but on some graphics chips (seen on Intel Xe) the
      // half-precision math never produces the end-of-answer token and the text loops.
      // q4 keeps full-precision activations and stops where it should.
      dtype: device === 'webgpu' ? 'q4' : 'q8',
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status !== 'progress' || !p.file) return
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 })
        let loaded = 0
        let total = 0
        for (const f of files.values()) {
          loaded += f.loaded
          total += f.total
        }
        onProgress?.({ ratio: total ? loaded / total : null, loadedBytes: loaded })
      }
    })) as Generator
    return { id, device, lib, generator }
  })()
  loading.catch(() => {
    loading = null
  })
  return loading
}

export interface Generation {
  done: Promise<string>
  stop: () => void
}

/** Writes an answer token by token. `onText` gets the whole answer so far. */
export function generate(model: Loaded, messages: ChatMessage[], onText: (text: string) => void): Generation {
  const { lib, generator } = model
  const stopper = new lib.InterruptableStoppingCriteria()
  let text = ''
  const streamer = new lib.TextStreamer(generator.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (chunk) => {
      text += chunk
      onText(text)
    }
  })
  const done = generator(messages, {
    max_new_tokens: 140,
    do_sample: false,
    repetition_penalty: 1.2,
    no_repeat_ngram_size: 4,
    streamer,
    stopping_criteria: stopper
  }).then((out) => {
    const turns = out[0]?.generated_text ?? []
    const last = turns[turns.length - 1]
    return tidyAnswer(last?.role === 'assistant' ? last.content : text)
  })
  return { done, stop: () => stopper.interrupt() }
}

/** Cuts an answer that ran out of tokens back to its last full sentence. */
function tidyAnswer(text: string): string {
  const t = text.trim()
  if (/[.!?…)]$/.test(t)) return t
  const end = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? '))
  return end > 0 ? t.slice(0, end + 1) : t
}

/**
 * The conversation the model sees. The facts sit right next to the question:
 * a model this small follows what's close to the question better than a long
 * system message.
 */
export function promptFor(opts: { name: string; language: string; email: string; facts: string[]; question: string }): ChatMessage[] {
  const facts = opts.facts.length ? opts.facts.map((f) => `- ${f}`).join('\n') : '- (nothing)'
  const unsure = `I'm not sure. Please write to the crew${opts.email ? ` at ${opts.email}` : ''}.`
  return [
    {
      role: 'system',
      content: `You are ${opts.name}, the customer service assistant of HasarMedya, the website of the Kalıcı Hasar dubbing crew. You answer in ${opts.language}, in one to three short sentences.`
    },
    {
      role: 'user',
      content: [
        'Facts about the crew:',
        facts,
        '',
        `Question: ${opts.question}`,
        '',
        `Answer only with what the facts say. Do not promise anything the facts don't mention. If the facts don't answer the question, reply: "${unsure}" (translated to ${opts.language}).`
      ].join('\n')
    }
  ]
}
