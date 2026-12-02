// Recording check: measures a decoded audio file and judges the RECORDING
// TECHNIQUE against common home-studio practice.
//
// What this does NOT judge: acting, intonation, pronunciation, pacing or
// anything else about the performance. It only sees numbers (levels, clipping,
// noise). A technically clean take can still be a bad read, and the reverse.
//
// Pure module: no DOM, no React, no network, no storage. It takes samples in
// and returns plain numbers and ids out, so it can be tested in Node.
//
// Privacy: nothing here keeps or sends the samples or the file name. The only
// thing that ever leaves this module is `toFacts()`, which contains numbers and
// finding titles, never audio data and never a file name.

// ---------------------------------------------------------------------------
// Constants. All thresholds are conservative rules of thumb, not standards.
// ---------------------------------------------------------------------------

/** Floor used instead of -Infinity, so every level is a finite number. */
export const MIN_DB = -120

/** A sample at or above this magnitude counts as clipped (0.999 is about -0.009 dBFS). */
const CLIP_LEVEL = 0.999
/** This many clipped samples in a row is real clipping; a lone full-scale sample can be a legitimate peak. */
const CLIP_RUN_PROBLEM = 3

/** Peak above this leaves almost no headroom for the next loud word. */
const PEAK_HOT_DB = -1
/** Peak below this is a very quiet recording; raising it later also raises the noise. */
const PEAK_QUIET_DB = -18

/** Noise floor (quietest 10% of the 50 ms windows) above this is audible hiss or room noise. */
const NOISE_WARN_DB = -50
/** ... and above this it is a problem. Roughly where noise reduction starts to damage the voice. */
const NOISE_PROBLEM_DB = -40
/** The noise estimate needs pauses to find. Shorter clips are not judged on it. */
const NOISE_MIN_SEC = 3
/** The quietest windows must sit at least this far below the average level. Otherwise there were no pauses and the "floor" is the voice itself, not noise. */
const NOISE_PAUSE_GAP_DB = 6

/** Below this a recording is "low sample rate". 44.1 kHz is CD quality. */
const SAMPLE_RATE_MIN = 44100
/** A 1 s clip is too short for the level and noise numbers to mean much. */
const DURATION_MIN_SEC = 1
/** Delivery bit depth: 24-bit is the usual request (lesson "The delivery file"). */
const BIT_DEPTH_MIN = 24

/** A 50 ms window is short enough to see pauses between words and long enough to average out. */
const WINDOW_SEC = 0.05
/** The quietest share of windows that estimates the noise floor. */
const NOISE_FRACTION = 0.1
/** Windows quieter than this are counted as near-silent (dead air). */
const SILENCE_DB = -60
/** More than this share of near-silent windows hints at a muted mic or very long gaps. */
const SILENCE_WARN_RATIO = 0.5
/** DC offset (mean value, as a fraction of full scale) above 1% shifts the waveform off centre. */
const DC_WARN = 0.01

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** What the file itself says, read from the WAV header. `null` where it is not known. */
export interface SourceInfo {
  /** 'wav' when the file starts with a RIFF/WAVE header, otherwise 'other' (compressed or unknown). */
  format: 'wav' | 'other'
  /** The file's own sample rate. Browsers resample on decode, so the decoded rate says nothing about it. */
  sampleRate: number | null
  bitDepth: number | null
  channels: number | null
}

export interface AudioMetrics {
  durationSec: number
  channels: number
  /** The rate of the samples that were measured (the decoder's, not necessarily the file's). */
  sampleRate: number
  peakDb: number
  rmsDb: number
  /** Share of samples (0..1) at or above the clip level, over all channels. */
  clippedRatio: number
  clippedSamples: number
  /** Longest run of consecutive clipped samples in any one channel. */
  longestClipRun: number
  /** Share of 50 ms windows (0..1) quieter than the silence level. */
  silenceRatio: number
  noiseFloorDb: number
  /** Largest per-channel mean, as a fraction of full scale (0..1). */
  dcOffset: number
  source?: SourceInfo
}

export type FindingId =
  | 'ok'
  | 'empty'
  | 'too-short'
  | 'clipping'
  | 'hot-peak'
  | 'too-quiet'
  | 'noise-high'
  | 'noise-problem'
  | 'low-sample-rate'
  | 'multichannel'
  | 'bit-depth'
  | 'not-wav'
  | 'dc-offset'
  | 'mostly-silent'

export type Level = 'ok' | 'warn' | 'problem'

export interface Finding {
  id: FindingId
  level: Level
}

// ---------------------------------------------------------------------------
// Measuring
// ---------------------------------------------------------------------------

const toDb = (linear: number): number => (linear > 1e-6 ? Math.max(MIN_DB, 20 * Math.log10(linear)) : MIN_DB)

function emptyMetrics(channels: number, sampleRate: number): AudioMetrics {
  return {
    durationSec: 0,
    channels,
    sampleRate,
    peakDb: MIN_DB,
    rmsDb: MIN_DB,
    clippedRatio: 0,
    clippedSamples: 0,
    longestClipRun: 0,
    silenceRatio: 0,
    noiseFloorDb: MIN_DB,
    dcOffset: 0
  }
}

/**
 * Measures decoded audio in one pass over the samples. The inner loop does
 * not allocate; the only allocation is one number per 50 ms window.
 * Empty or invalid input gives a safe all-floor result (never -Infinity or NaN).
 */
export function measure(channels: Float32Array[], sampleRate: number): AudioMetrics {
  const nCh = channels.length
  if (nCh === 0 || !(sampleRate > 0)) return emptyMetrics(nCh, sampleRate > 0 ? sampleRate : 0)

  let len = Infinity
  for (let c = 0; c < nCh; c++) len = Math.min(len, channels[c].length)
  if (len === 0 || !Number.isFinite(len)) return emptyMetrics(nCh, sampleRate)

  const win = Math.max(1, Math.round(sampleRate * WINDOW_SEC))
  const nWin = Math.ceil(len / win)
  const winPower = new Float32Array(nWin)
  const runs = new Int32Array(nCh)
  const sums = new Float64Array(nCh)

  let peak = 0
  let totalSq = 0
  let clipped = 0
  let longest = 0

  for (let w = 0; w < nWin; w++) {
    const start = w * win
    const end = Math.min(len, start + win)
    let winSq = 0
    for (let c = 0; c < nCh; c++) {
      const d = channels[c]
      let sq = 0
      let sum = 0
      let run = runs[c]
      for (let i = start; i < end; i++) {
        const x = d[i]
        const a = x < 0 ? -x : x
        if (a > peak) peak = a
        sq += x * x
        sum += x
        if (a >= CLIP_LEVEL) {
          clipped++
          run++
          if (run > longest) longest = run
        } else {
          run = 0
        }
      }
      runs[c] = run
      sums[c] += sum
      winSq += sq
    }
    totalSq += winSq
    winPower[w] = winSq / ((end - start) * nCh)
  }

  if (!Number.isFinite(totalSq) || !Number.isFinite(peak)) return emptyMetrics(nCh, sampleRate)

  // A last window shorter than half a window is too noisy to count.
  const tail = len % win
  const valid = tail === 0 || tail >= win / 2 || nWin === 1 ? nWin : nWin - 1

  let silent = 0
  const silencePower = 10 ** (SILENCE_DB / 10)
  for (let w = 0; w < valid; w++) if (winPower[w] < silencePower) silent++

  const quiet = winPower.slice(0, valid).sort()
  const k = Math.max(1, Math.floor(valid * NOISE_FRACTION))
  let quietSum = 0
  for (let i = 0; i < k; i++) quietSum += quiet[i]

  let dc = 0
  for (let c = 0; c < nCh; c++) dc = Math.max(dc, Math.abs(sums[c] / len))

  return {
    durationSec: len / sampleRate,
    channels: nCh,
    sampleRate,
    peakDb: toDb(peak),
    rmsDb: toDb(Math.sqrt(totalSq / (len * nCh))),
    clippedRatio: clipped / (len * nCh),
    clippedSamples: clipped,
    longestClipRun: longest,
    silenceRatio: silent / valid,
    noiseFloorDb: toDb(Math.sqrt(quietSum / k)),
    dcOffset: dc
  }
}

// ---------------------------------------------------------------------------
// WAV header (the file's own format; browsers resample on decode)
// ---------------------------------------------------------------------------

const ascii = (b: Uint8Array, at: number, text: string): boolean => {
  if (at + text.length > b.length) return false
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false
  return true
}

/**
 * Reads the format of a file from its first bytes. Only header fields are
 * read (sample rate, bit depth, channels), never the audio. Pass at least the
 * first 64 KB. Anything that is not a RIFF/WAVE file is `format: 'other'`.
 */
export function readSource(head: Uint8Array): SourceInfo {
  const other: SourceInfo = { format: 'other', sampleRate: null, bitDepth: null, channels: null }
  if (!ascii(head, 0, 'RIFF') || !ascii(head, 8, 'WAVE')) return other
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
  let at = 12
  // Walk the chunks until "fmt " (usually first, but LIST and others can come before it).
  while (at + 8 <= head.length) {
    const size = view.getUint32(at + 4, true)
    if (ascii(head, at, 'fmt ')) {
      if (size < 16 || at + 8 + 16 > head.length) return other
      const channels = view.getUint16(at + 10, true)
      const sampleRate = view.getUint32(at + 12, true)
      const bitDepth = view.getUint16(at + 22, true)
      return {
        format: 'wav',
        sampleRate: sampleRate > 0 ? sampleRate : null,
        bitDepth: bitDepth > 0 ? bitDepth : null,
        channels: channels > 0 ? channels : null
      }
    }
    at += 8 + size + (size % 2)
  }
  return other
}

// ---------------------------------------------------------------------------
// Judging
// ---------------------------------------------------------------------------

const ORDER: Record<Level, number> = { problem: 0, warn: 1, ok: 2 }

/**
 * Deterministic rules. Returns problems first, then warnings; a recording
 * with nothing to report gets a single 'ok'. Judges recording technique only,
 * never the performance.
 */
export function assess(m: AudioMetrics): Finding[] {
  if (m.durationSec <= 0) return [{ id: 'empty', level: 'problem' }]

  const out: Finding[] = []
  const add = (id: FindingId, level: Level) => out.push({ id, level })
  const reliable = m.durationSec >= DURATION_MIN_SEC

  if (!reliable) add('too-short', 'warn')

  // Clipping first: when it is there, "hot peak" would only say the same thing again.
  const clipping = m.longestClipRun >= CLIP_RUN_PROBLEM
  if (clipping) add('clipping', 'problem')
  else if (m.peakDb > PEAK_HOT_DB || m.clippedSamples > 0) add('hot-peak', 'warn')
  if (m.peakDb < PEAK_QUIET_DB) add('too-quiet', 'warn')

  if (m.durationSec >= NOISE_MIN_SEC && m.noiseFloorDb < m.rmsDb - NOISE_PAUSE_GAP_DB) {
    if (m.noiseFloorDb > NOISE_PROBLEM_DB) add('noise-problem', 'problem')
    else if (m.noiseFloorDb > NOISE_WARN_DB) add('noise-high', 'warn')
  }
  if (reliable && m.silenceRatio > SILENCE_WARN_RATIO) add('mostly-silent', 'warn')

  // The file's own rate when known (WAV); the decoder's rate is not the file's.
  const rate = m.source ? m.source.sampleRate : m.sampleRate
  if (rate !== null && rate < SAMPLE_RATE_MIN) add('low-sample-rate', 'warn')
  const bits = m.source?.bitDepth ?? null
  if (bits !== null && bits < BIT_DEPTH_MIN) add('bit-depth', 'warn')
  if (m.source && m.source.format === 'other') add('not-wav', 'warn')
  if (m.channels > 1) add('multichannel', 'warn')
  if (m.dcOffset > DC_WARN) add('dc-offset', 'warn')

  if (out.length === 0) return [{ id: 'ok', level: 'ok' }]
  // Array.prototype.sort is stable: rule order is kept inside a level.
  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level])
}

// ---------------------------------------------------------------------------
// Formatting and the text for E.V.A
// ---------------------------------------------------------------------------

/** "-12.0 dBFS" in the locale's number format; the floor shows as "≤ -120 dBFS". */
export function formatDb(db: number, locale: string): string {
  if (db <= MIN_DB + 0.05) return `≤ ${MIN_DB} dBFS`
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(db)} dBFS`
}

/** One knowledge entry, the shape E.V.A's server takes (id, title, answer). */
export interface FactEntry {
  id: string
  title: string
  answer: string
}

type Lang = 'en' | 'tr'

const FACT_TEXT = {
  en: {
    scope:
      'These are automatic measurements of recording technique only. They say nothing about acting, intonation or delivery.',
    measuresTitle: 'Measured values of the recording',
    duration: 'Duration',
    channels: 'Channels',
    rate: 'Sample rate (decoded)',
    source: 'File format',
    unknown: 'unknown',
    notWav: 'not WAV (compressed or unknown)',
    peak: 'Peak level',
    rms: 'Average level (RMS)',
    clipped: 'Clipped samples',
    clippedRun: 'longest run',
    samples: 'samples',
    noise: 'Noise floor estimate',
    silence: 'Near-silent share of the recording',
    dc: 'DC offset',
    findingsTitle: 'What the automatic rules found',
    levels: { ok: 'OK', warn: 'WARNING', problem: 'PROBLEM' },
    titles: {
      ok: 'Nothing to fix in the measured values',
      empty: 'The file has no audio',
      'too-short': 'Under 1 second, measurements are unreliable',
      clipping: 'Clipping: the peaks are cut off',
      'hot-peak': 'Peak is very hot, almost no headroom',
      'too-quiet': 'Recording level is very low',
      'noise-high': 'Background noise is audible',
      'noise-problem': 'Background noise is high',
      'low-sample-rate': 'Sample rate is below 44.1 kHz',
      multichannel: 'More than one channel; mono is enough for speech',
      'bit-depth': 'Bit depth is below 24-bit',
      'not-wav': 'Not a WAV file',
      'dc-offset': 'The waveform is shifted off centre (DC offset)',
      'mostly-silent': 'More than half of the recording is near silence'
    } satisfies Record<FindingId, string>,
    criteriaTitle: 'Delivery criteria of the Academy lesson "The delivery file"',
    criteria: [
      'Format: uncompressed WAV.',
      'Sample rate 48 kHz, 24-bit depth, a single channel (mono).',
      'Peak level roughly between -12 and -6 dBFS.',
      'No clipping.',
      'Raw, unprocessed recording: no noise reduction, compression, EQ or normalising, so the next stage can decide.'
    ]
  },
  tr: {
    scope:
      'Bunlar yalnızca kayıt tekniğinin otomatik ölçümleridir. Oyunculuk, tonlama ya da seslendirme hakkında hiçbir şey söylemez.',
    measuresTitle: 'Kaydın ölçülen değerleri',
    duration: 'Süre',
    channels: 'Kanal sayısı',
    rate: 'Örnekleme hızı (çözülmüş)',
    source: 'Dosya biçimi',
    unknown: 'bilinmiyor',
    notWav: 'WAV değil (sıkıştırılmış ya da bilinmiyor)',
    peak: 'Tepe seviyesi',
    rms: 'Ortalama seviye (RMS)',
    clipped: 'Kırpılmış örnekler',
    clippedRun: 'en uzun dizi',
    samples: 'örnek',
    noise: 'Taban gürültüsü tahmini',
    silence: 'Kaydın sessize yakın payı',
    dc: 'DC kayması',
    findingsTitle: 'Otomatik kuralların bulduğu sonuçlar',
    levels: { ok: 'TAMAM', warn: 'UYARI', problem: 'SORUN' },
    titles: {
      ok: 'Ölçülen değerlerde düzeltilecek bir şey yok',
      empty: 'Dosyada ses yok',
      'too-short': '1 saniyeden kısa, ölçümler güvenilir değil',
      clipping: 'Kırpılma var: tepeler kesilmiş',
      'hot-peak': 'Tepe çok yüksek, neredeyse pay kalmamış',
      'too-quiet': 'Kayıt seviyesi çok düşük',
      'noise-high': 'Arka plan gürültüsü duyulur düzeyde',
      'noise-problem': 'Arka plan gürültüsü yüksek',
      'low-sample-rate': 'Örnekleme hızı 44,1 kHz altında',
      multichannel: 'Birden fazla kanal var, konuşma için mono yeterli',
      'bit-depth': 'Bit derinliği 24 bitin altında',
      'not-wav': 'Dosya WAV değil',
      'dc-offset': 'Dalga biçimi merkezden kaymış (DC kayması)',
      'mostly-silent': 'Kaydın yarısından fazlası sessize yakın'
    } satisfies Record<FindingId, string>,
    criteriaTitle: 'Akademi "Teslim dosyası" dersinin teslim ölçütleri',
    criteria: [
      'Biçim: sıkıştırılmamış WAV.',
      'Örnekleme hızı 48 kHz, 24 bit derinlik, tek kanal (mono).',
      'Tepe seviyesi kabaca -12 ile -6 dBFS arası.',
      'Kırpılma yok.',
      'Ham, işlenmemiş kayıt: gürültü giderme, sıkıştırma, eşitleme ya da normalize yok; işleme kararı sonraki aşamaya kalır.'
    ]
  }
} as const

/**
 * The text E.V.A gets: three knowledge entries (measured values, rule
 * findings, delivery criteria). Only numbers, finding titles and the fixed
 * criteria. No file name, no audio, nothing derived from the waveform beyond
 * these summary numbers.
 */
export function toFacts(m: AudioMetrics, findings: Finding[], locale: string): FactEntry[] {
  const lang: Lang = locale === 'tr' ? 'tr' : 'en'
  const f = FACT_TEXT[lang]
  const num = (n: number, digits: number) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
  const pct = (r: number) => `${num(r * 100, 2)}%`

  let source: string = f.unknown
  if (m.source?.format === 'other') source = f.notWav
  else if (m.source?.format === 'wav') {
    const parts = ['WAV']
    if (m.source.bitDepth !== null) parts.push(`${m.source.bitDepth}-bit`)
    if (m.source.sampleRate !== null) parts.push(`${m.source.sampleRate} Hz`)
    source = parts.join(', ')
  }

  const measures = [
    f.scope,
    `${f.duration}: ${num(m.durationSec, 1)} s`,
    // Spelled out: given the bare number, the model once described a mono file as two-channel.
    `${f.channels}: ${m.channels} (${m.channels === 1 ? 'mono' : m.channels === 2 ? 'stereo' : 'multichannel'})`,
    `${f.rate}: ${m.sampleRate} Hz`,
    `${f.source}: ${source}`,
    `${f.peak}: ${formatDb(m.peakDb, locale)}`,
    `${f.rms}: ${formatDb(m.rmsDb, locale)}`,
    `${f.clipped}: ${pct(m.clippedRatio)} (${f.clippedRun}: ${m.longestClipRun} ${f.samples})`,
    `${f.noise}: ${formatDb(m.noiseFloorDb, locale)}`,
    `${f.silence}: ${num(m.silenceRatio * 100, 0)}%`,
    `${f.dc}: ${pct(m.dcOffset)}`
  ].join('\n')

  const rules = findings.map((x) => `${f.levels[x.level]} (${x.id}): ${f.titles[x.id]}`).join('\n')

  return [
    { id: 'audio-measures', title: f.measuresTitle, answer: measures },
    { id: 'audio-findings', title: f.findingsTitle, answer: rules },
    { id: 'audio-criteria', title: f.criteriaTitle, answer: f.criteria.map((c) => `- ${c}`).join('\n') }
  ]
}
