import { describe, expect, it } from 'vitest'

import type { AudioMetrics } from '../academy/audio'
import { STALE_DAYS, isStale, pickMetrics, sanitizeCheck } from './lastCheck'
import { courseProgress, isFinished, isStarted, nameOf, nextLesson } from './snapshot'
import { hasPrefs, sanitizePrefs } from './wizardPrefs'

const metrics: AudioMetrics = {
  durationSec: 10, channels: 1, sampleRate: 48000, peakDb: -6, rmsDb: -20, clippedRatio: 0, clippedSamples: 0,
  longestClipRun: 0, silenceRatio: 0, noiseFloorDb: -60, dcOffset: 0, source: { format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 1 }
}

describe('last check storage format', () => {
  it('keeps the numbers and finding ids and nothing else', () => {
    const dirty = { ...metrics, fileName: 'secret-take.wav', samples: [1, 2, 3], source: { ...metrics.source, path: 'C:/x' } } as unknown as AudioMetrics
    const check = sanitizeCheck({ at: '2026-12-01T10:00:00Z', metrics: dirty, findings: [{ id: 'ok', level: 'ok', note: 'my note' }], note: 'private' })
    const json = JSON.stringify(check)
    expect(check).not.toBeNull()
    expect(json).not.toContain('secret-take')
    expect(json).not.toContain('samples')
    expect(json).not.toContain('my note')
    expect(json).not.toContain('private')
    expect(json).not.toContain('C:/x')
    expect(Object.keys(check!).sort()).toEqual(['at', 'findings', 'metrics'])
  })

  it('rejects tampered or incomplete values', () => {
    expect(sanitizeCheck(null)).toBeNull()
    expect(sanitizeCheck({ at: 'yesterday', metrics, findings: [] })).toBeNull()
    expect(sanitizeCheck({ at: '2026-12-01T10:00:00Z', metrics: { ...metrics, peakDb: NaN }, findings: [] })).toBeNull()
    expect(sanitizeCheck({ at: '2026-12-01T10:00:00Z', metrics: { ...metrics, peakDb: 'loud' }, findings: [] })).toBeNull()
    expect(pickMetrics({ ...metrics, clippedRatio: 2 })).toBeNull()
  })

  it('drops unknown finding ids and levels', () => {
    const check = sanitizeCheck({
      at: '2026-12-01T10:00:00Z',
      metrics,
      findings: [{ id: 'noise-high', level: 'warn' }, { id: '<script>', level: 'warn' }, { id: 'clipping', level: 'fatal' }]
    })
    expect(check!.findings).toEqual([{ id: 'noise-high', level: 'warn' }])
  })

  it('calls a check old after a week', () => {
    const check = sanitizeCheck({ at: '2026-12-01T10:00:00Z', metrics, findings: [] })!
    expect(STALE_DAYS).toBe(7)
    expect(isStale(check, new Date('2026-12-08T09:00:00Z'))).toBe(false)
    expect(isStale(check, new Date('2026-12-08T11:00:00Z'))).toBe(true)
  })
})

describe('wizard preferences storage format', () => {
  it('keeps valid answers and drops the rest', () => {
    const prefs = sanitizePrefs({ platforms: ['pc', 'amiga'], moods: ['horror', 'story', 'chill'], session: 'long', difficulty: 3, players: 'x', turkish: 'required', extra: 1 })
    expect(prefs).toEqual({ platforms: ['pc'], moods: ['horror', 'story'], session: 'long', difficulty: 3, players: null, turkish: 'required' })
  })

  it('treats an empty or broken value as no preferences', () => {
    expect(sanitizePrefs(null)).toBeNull()
    expect(sanitizePrefs('x')).toBeNull()
    expect(sanitizePrefs({ platforms: [], moods: [], session: null, difficulty: null, players: null, turkish: null })).toBeNull()
    expect(hasPrefs(null)).toBe(false)
  })
})

describe('course progress', () => {
  const raw = {
    id: 'c', slug: 'c', title: { tr: 'K', en: 'C' }, level: 'beginner' as const,
    lessons: [1, 2, 3].map((n) => ({ id: `l${n}`, title: { tr: `D${n}`, en: `L${n}` } }))
  }

  it('counts finished lessons and finds the next one in course order', () => {
    const p = courseProgress(raw, ['l1', 'l3', 'gone'])
    expect(p.done).toBe(2)
    expect(p.total).toBe(3)
    expect(p.next?.id).toBe('l2')
    expect(isStarted(p)).toBe(true)
    expect(nextLesson({ courses: [courseProgress(raw, []), p] })?.lesson.id).toBe('l2')
  })

  it('knows a finished course and a course not started', () => {
    expect(isFinished(courseProgress(raw, ['l1', 'l2', 'l3']))).toBe(true)
    expect(courseProgress(raw, ['l1', 'l2', 'l3']).next).toBeUndefined()
    expect(isStarted(courseProgress(raw, []))).toBe(false)
    expect(nextLesson({ courses: [courseProgress(raw, [])] })).toBeNull()
  })

  it('prefers the display name', () => {
    expect(nameOf({ displayName: ' Ada ', username: 'ada1' })).toBe('Ada')
    expect(nameOf({ username: 'ada1' })).toBe('ada1')
  })
})
