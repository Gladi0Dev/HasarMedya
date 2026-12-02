import { describe, expect, it } from 'vitest'
import { MIN_DB, assess, formatDb, measure, readSource, toFacts, type AudioMetrics, type Finding } from './audio'

const RATE = 48000

/** Small seeded generator (mulberry32), so noise is the same on every run. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const dbToLin = (db: number) => 10 ** (db / 20)

function sine(peakDb: number, sec: number, hz = 220, rate = RATE): Float32Array {
  const out = new Float32Array(Math.round(sec * rate))
  const a = dbToLin(peakDb)
  for (let i = 0; i < out.length; i++) out[i] = a * Math.sin((2 * Math.PI * hz * i) / rate)
  return out
}

/**
 * Speech-like signal: 0.5 s tone bursts (peak 0.3) with 0.5 s pauses that hold only
 * uniform noise at the given RMS level. The noise floor estimate should land near `noiseRmsDb`.
 */
function burstsWithNoise(noiseRmsDb: number, sec: number): Float32Array {
  const rand = rng(1234)
  const out = new Float32Array(Math.round(sec * RATE))
  // Uniform noise in [-a, a] has RMS a / sqrt(3).
  const a = dbToLin(noiseRmsDb) * Math.sqrt(3)
  const half = RATE / 2
  for (let i = 0; i < out.length; i++) {
    const talking = Math.floor(i / half) % 2 === 0
    const noise = (rand() * 2 - 1) * a
    out[i] = talking ? 0.3 * Math.sin((2 * Math.PI * 220 * i) / RATE) + noise : noise
  }
  return out
}

const ids = (f: Finding[]) => f.map((x) => x.id)
const level = (f: Finding[], id: string) => f.find((x) => x.id === id)?.level

describe('measure', () => {
  it('reads a -12 dBFS sine: peak -12, RMS -15', () => {
    const m = measure([sine(-12, 2)], RATE)
    expect(m.peakDb).toBeCloseTo(-12, 1)
    expect(Math.abs(m.rmsDb - -15.01)).toBeLessThan(0.1)
    expect(m.channels).toBe(1)
    expect(m.durationSec).toBeCloseTo(2, 5)
    expect(m.clippedSamples).toBe(0)
    expect(m.longestClipRun).toBe(0)
    expect(m.dcOffset).toBeLessThan(0.001)
  })

  it('counts clipped samples and the longest run', () => {
    const x = sine(6, 1) // amplitude about 2, hard-limited below
    for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i]))
    const m = measure([x], RATE)
    expect(m.clippedSamples).toBeGreaterThan(0)
    expect(m.longestClipRun).toBeGreaterThanOrEqual(3)
    expect(m.clippedRatio).toBeGreaterThan(0)
    expect(m.peakDb).toBeCloseTo(0, 1)
  })

  it('measures silence with finite numbers only', () => {
    const m = measure([new Float32Array(2 * RATE)], RATE)
    for (const v of Object.values(m)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true)
    expect(m.peakDb).toBe(MIN_DB)
    expect(m.rmsDb).toBe(MIN_DB)
    expect(m.noiseFloorDb).toBe(MIN_DB)
    expect(m.silenceRatio).toBe(1)
  })

  it('handles empty input safely', () => {
    for (const m of [measure([], RATE), measure([new Float32Array(0)], RATE), measure([sine(-12, 1)], 0)]) {
      expect(m.durationSec).toBe(0)
      expect(m.peakDb).toBe(MIN_DB)
      expect(Number.isFinite(m.rmsDb)).toBe(true)
      expect(Number.isNaN(m.noiseFloorDb)).toBe(false)
    }
  })

  it('uses the shortest channel when lengths differ', () => {
    const m = measure([sine(-12, 1), sine(-12, 0.5)], RATE)
    expect(m.durationSec).toBeCloseTo(0.5, 5)
    expect(m.channels).toBe(2)
  })

  it('reports a DC offset', () => {
    const x = sine(-12, 1)
    for (let i = 0; i < x.length; i++) x[i] += 0.05
    expect(measure([x], RATE).dcOffset).toBeCloseTo(0.05, 3)
  })

  it('does not return NaN for NaN samples', () => {
    const x = sine(-12, 1)
    x[10] = NaN
    const m = measure([x], RATE)
    expect(Number.isNaN(m.peakDb)).toBe(false)
    expect(Number.isNaN(m.rmsDb)).toBe(false)
  })
})

describe('assess', () => {
  it('gives a lone ok for a clean -12 dBFS sine', () => {
    expect(assess(measure([sine(-12, 2)], RATE))).toEqual([{ id: 'ok', level: 'ok' }])
  })

  it('flags a clipped sine as a clipping problem, first in the list', () => {
    const x = sine(6, 2)
    for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i]))
    const f = assess(measure([x], RATE))
    expect(level(f, 'clipping')).toBe('problem')
    expect(f[0].id).toBe('clipping')
    expect(ids(f)).not.toContain('hot-peak')
  })

  it('warns about a hot peak without clipping', () => {
    const f = assess(measure([sine(-0.5, 2)], RATE))
    expect(level(f, 'hot-peak')).toBe('warn')
    expect(ids(f)).not.toContain('clipping')
  })

  it('warns about a very quiet recording', () => {
    expect(level(assess(measure([sine(-30, 2)], RATE)), 'too-quiet')).toBe('warn')
  })

  it('does not break on silence and does not report ok', () => {
    const m = measure([new Float32Array(2 * RATE)], RATE)
    const f = assess(m)
    expect(f.length).toBeGreaterThan(0)
    expect(ids(f)).toContain('mostly-silent')
    expect(ids(f)).not.toContain('ok')
  })

  it('reports empty input as a problem', () => {
    expect(assess(measure([], RATE))).toEqual([{ id: 'empty', level: 'problem' }])
    expect(assess(measure([new Float32Array(0)], RATE))).toEqual([{ id: 'empty', level: 'problem' }])
  })

  it('warns about stereo', () => {
    const f = assess(measure([sine(-12, 2), sine(-12, 2)], RATE))
    expect(level(f, 'multichannel')).toBe('warn')
  })

  it('warns about a clip shorter than one second', () => {
    const f = assess(measure([sine(-12, 0.5)], RATE))
    expect(level(f, 'too-short')).toBe('warn')
  })

  it('warns about a DC offset', () => {
    const x = sine(-14, 2)
    for (let i = 0; i < x.length; i++) x[i] += 0.05
    expect(level(assess(measure([x], RATE)), 'dc-offset')).toBe('warn')
  })

  it('warns about a low decoded sample rate', () => {
    expect(level(assess(measure([sine(-12, 2, 220, 22050)], 22050)), 'low-sample-rate')).toBe('warn')
  })

  describe('noise floor from pauses', () => {
    it('estimates the floor within 1.5 dB and says ok for -60 dB noise', () => {
      const m = measure([burstsWithNoise(-60, 6)], RATE)
      expect(Math.abs(m.noiseFloorDb - -60)).toBeLessThan(1.5)
      expect(assess(m)).toEqual([{ id: 'ok', level: 'ok' }])
    })
    it('warns at -45 dB noise', () => {
      const m = measure([burstsWithNoise(-45, 6)], RATE)
      expect(Math.abs(m.noiseFloorDb - -45)).toBeLessThan(1.5)
      const f = assess(m)
      expect(level(f, 'noise-high')).toBe('warn')
      expect(ids(f)).not.toContain('noise-problem')
    })
    it('reports a problem at -35 dB noise', () => {
      const m = measure([burstsWithNoise(-35, 6)], RATE)
      expect(Math.abs(m.noiseFloorDb - -35)).toBeLessThan(1.5)
      const f = assess(m)
      expect(level(f, 'noise-problem')).toBe('problem')
      expect(ids(f)).not.toContain('noise-high')
    })
    it('does not judge noise on a steady tone with no pauses', () => {
      // A constant loud tone has no quiet windows, so the "floor" is the tone itself.
      const f = assess(measure([sine(-12, 6)], RATE))
      expect(ids(f)).not.toContain('noise-problem')
      expect(ids(f)).not.toContain('noise-high')
    })
    it('does not judge noise on clips shorter than 3 seconds', () => {
      const f = assess(measure([burstsWithNoise(-35, 2.5)], RATE))
      expect(ids(f)).not.toContain('noise-problem')
    })
  })

  describe('file format (source info)', () => {
    const base = measure([sine(-12, 2)], RATE)
    const withSource = (source: AudioMetrics['source']): AudioMetrics => ({ ...base, source })

    it('accepts 24-bit 48 kHz WAV', () => {
      const m = withSource({ format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 1 })
      expect(assess(m)).toEqual([{ id: 'ok', level: 'ok' }])
    })
    it('warns for 16-bit and for 22.05 kHz files', () => {
      const f = assess(withSource({ format: 'wav', sampleRate: 22050, bitDepth: 16, channels: 1 }))
      expect(ids(f)).toContain('low-sample-rate')
      expect(ids(f)).toContain('bit-depth')
    })
    it('warns for non-WAV files', () => {
      expect(level(assess(withSource({ format: 'other', sampleRate: null, bitDepth: null, channels: null })), 'not-wav')).toBe(
        'warn'
      )
    })
  })

  it('sorts problems before warnings', () => {
    const x = sine(6, 0.5)
    for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i]))
    const f = assess(measure([x, x], RATE))
    const order = f.map((y) => (y.level === 'problem' ? 0 : 1))
    expect(order).toEqual([...order].sort())
    expect(f[0].level).toBe('problem')
  })
})

/** Builds a minimal WAV header (RIFF + fmt chunk, optionally a LIST chunk before fmt). */
function wavHeader(opts: { rate: number; bits: number; channels: number; listFirst?: boolean }): Uint8Array {
  const parts: number[] = []
  const str = (s: string) => [...s].forEach((c) => parts.push(c.charCodeAt(0)))
  const u16 = (n: number) => parts.push(n & 255, (n >> 8) & 255)
  const u32 = (n: number) => parts.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255)
  str('RIFF')
  u32(0)
  str('WAVE')
  if (opts.listFirst) {
    str('LIST')
    u32(5) // odd size: a pad byte follows
    parts.push(1, 2, 3, 4, 5, 0)
  }
  str('fmt ')
  u32(16)
  u16(1)
  u16(opts.channels)
  u32(opts.rate)
  u32((opts.rate * opts.channels * opts.bits) / 8)
  u16((opts.channels * opts.bits) / 8)
  u16(opts.bits)
  str('data')
  u32(0)
  return Uint8Array.from(parts)
}

describe('readSource', () => {
  it('reads a 16-bit 44.1 kHz mono header', () => {
    expect(readSource(wavHeader({ rate: 44100, bits: 16, channels: 1 }))).toEqual({
      format: 'wav',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 1
    })
  })
  it('reads a 24-bit 48 kHz stereo header', () => {
    expect(readSource(wavHeader({ rate: 48000, bits: 24, channels: 2 }))).toEqual({
      format: 'wav',
      sampleRate: 48000,
      bitDepth: 24,
      channels: 2
    })
  })
  it('walks past a LIST chunk (with pad byte) to find fmt', () => {
    expect(readSource(wavHeader({ rate: 48000, bits: 24, channels: 1, listFirst: true })).sampleRate).toBe(48000)
  })
  it('works on a view that does not start at byte 0 of its buffer', () => {
    const h = wavHeader({ rate: 48000, bits: 24, channels: 1 })
    const padded = new Uint8Array(h.length + 7)
    padded.set(h, 7)
    expect(readSource(padded.subarray(7)).bitDepth).toBe(24)
  })
  it('calls non-WAV bytes "other"', () => {
    const other = { format: 'other', sampleRate: null, bitDepth: null, channels: null }
    expect(readSource(new TextEncoder().encode('ID3\u0003 definitely not a wav file at all'))).toEqual(other)
    expect(readSource(new Uint8Array(100))).toEqual(other)
  })
  it('does not throw on tiny or truncated buffers', () => {
    const other = { format: 'other', sampleRate: null, bitDepth: null, channels: null }
    expect(readSource(new Uint8Array(0))).toEqual(other)
    expect(readSource(new Uint8Array(5))).toEqual(other)
    expect(readSource(wavHeader({ rate: 48000, bits: 24, channels: 1 }).subarray(0, 20))).toEqual(other)
  })
})

describe('formatDb', () => {
  it('formats and floors', () => {
    expect(formatDb(-12, 'en')).toBe('-12.0 dBFS')
    expect(formatDb(MIN_DB, 'en')).toBe('≤ -120 dBFS')
  })
})

describe('toFacts', () => {
  const mono = measure([sine(-12, 2)], RATE)
  const stereo = measure([sine(-12, 2), sine(-12, 2)], RATE)

  it('returns three entries under 8 KB with only id, title and answer', () => {
    for (const locale of ['en', 'tr']) {
      const facts = toFacts(mono, assess(mono), locale)
      expect(facts.map((f) => f.id)).toEqual(['audio-measures', 'audio-findings', 'audio-criteria'])
      for (const f of facts) expect(Object.keys(f).sort()).toEqual(['answer', 'id', 'title'])
      expect(new TextEncoder().encode(JSON.stringify(facts)).length).toBeLessThan(8 * 1024)
    }
  })
  it('spells out mono and stereo', () => {
    expect(toFacts(mono, assess(mono), 'en')[0].answer).toContain('mono')
    expect(toFacts(stereo, assess(stereo), 'en')[0].answer).toContain('stereo')
  })
  it('carries no file name, even for a WAV source', () => {
    const m: AudioMetrics = { ...mono, source: { format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 1 } }
    const text = JSON.stringify(toFacts(m, assess(m), 'en'))
    expect(text).not.toMatch(/\.(wav|mp3|m4a|flac|ogg|aac)\b/i)
    expect(text).toContain('WAV, 24-bit, 48000 Hz')
  })
  it('lists every finding id', () => {
    const f = assess(stereo)
    const answer = toFacts(stereo, f, 'en')[1].answer
    for (const x of f) expect(answer).toContain(`(${x.id})`)
  })
  it('works for silence and empty input', () => {
    for (const m of [measure([new Float32Array(RATE)], RATE), measure([], RATE)]) {
      const text = JSON.stringify(toFacts(m, assess(m), 'en'))
      expect(text).not.toMatch(/NaN|Infinity/)
    }
  })
})
