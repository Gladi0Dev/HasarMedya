import { describe, expect, it } from 'vitest'

import type { Game } from '../../content/types'
import type { AudioMetrics, Finding, FindingId } from '../academy/audio'
import { SEED_COURSES, SEED_LESSONS } from '../academy/seed'
import type { Mark } from '../library/types'
import type { LastCheck } from '../member/lastCheck'
import { type CourseProgress, courseProgress } from '../member/snapshot'
import { EMPTY_PREFS } from '../member/wizardPrefs'
import { recommendCourses, targetLevel } from './courses'
import { ADJUST_MAX, ADJUST_MIN, hiddenGames, tasteAdjust, tasteOf } from './feedback'
import { FINDING_TOPICS, lessonsForFindings } from './findings'
import { recommendGames } from './games'

const ALL_FINDINGS: FindingId[] = [
  'ok', 'empty', 'too-short', 'clipping', 'hot-peak', 'too-quiet', 'noise-high', 'noise-problem',
  'low-sample-rate', 'multichannel', 'bit-depth', 'not-wav', 'dc-offset', 'mostly-silent'
]

const metrics: AudioMetrics = {
  durationSec: 10, channels: 1, sampleRate: 48000, peakDb: -6, rmsDb: -20, clippedRatio: 0, clippedSamples: 0,
  longestClipRun: 0, silenceRatio: 0, noiseFloorDb: -60, dcOffset: 0
}
const check = (...ids: FindingId[]): LastCheck => ({
  at: '2026-12-01T10:00:00.000Z',
  metrics,
  findings: ids.map((id): Finding => ({ id, level: id === 'ok' ? 'ok' : 'warn' }))
})

const seedCourse = (done: string[] = []): CourseProgress => {
  const c = SEED_COURSES[0]
  return courseProgress(
    { id: c.id, slug: c.slug, title: c.title, level: c.level, lessons: SEED_LESSONS.filter((l) => l.courseId === c.id).map((l) => ({ id: l.id, title: l.title })) },
    done
  )
}

const extra = (id: string, level: CourseProgress['level'], done = 0, total = 2): CourseProgress =>
  courseProgress(
    { id, slug: id, title: { tr: id, en: id }, level, lessons: Array.from({ length: total }, (_, i) => ({ id: `${id}-${i}`, title: { tr: `Ders ${i}`, en: `Lesson ${i}` } })) },
    Array.from({ length: done }, (_, i) => `${id}-${i}`)
  )

describe('finding to lesson table', () => {
  it('lists every finding id', () => {
    expect(Object.keys(FINDING_TOPICS).sort()).toEqual([...ALL_FINDINGS].sort())
  })

  it('points each finding at the right lesson of the sample course', () => {
    const c = seedCourse()
    const first = (id: FindingId) => lessonsForFindings([{ id }], [c])[0]?.lesson.id
    expect(first('noise-high')).toBe('lesson-room')
    expect(first('noise-problem')).toBe('lesson-room')
    expect(first('clipping')).toBe('lesson-gain')
    expect(first('hot-peak')).toBe('lesson-gain')
    expect(first('too-quiet')).toBe('lesson-gain')
    expect(first('multichannel')).toBe('lesson-delivery')
    expect(first('bit-depth')).toBe('lesson-delivery')
    expect(first('mostly-silent')).toBe('lesson-mic')
    expect(first('ok')).toBeUndefined()
    expect(first('too-short')).toBeUndefined()
  })

  it('skips a lesson the member already finished and falls to the next word', () => {
    const c = seedCourse(['lesson-room'])
    expect(lessonsForFindings([{ id: 'noise-high' }], [c])[0]?.lesson.id).toBe('lesson-mic')
    const all = seedCourse(SEED_LESSONS.map((l) => l.id))
    expect(lessonsForFindings([{ id: 'noise-high' }], [all])).toEqual([])
  })

  it('returns one pick per lesson and honours the limit', () => {
    const c = seedCourse()
    const picks = lessonsForFindings([{ id: 'clipping' }, { id: 'hot-peak' }, { id: 'noise-high' }, { id: 'multichannel' }], [c], 2)
    expect(picks.map((p) => p.lesson.id)).toEqual(['lesson-gain', 'lesson-room'])
  })
})

describe('recommendCourses', () => {
  it('puts the next lesson of a started course first', () => {
    const started = seedCourse(['lesson-room'])
    const recs = recommendCourses({ rank: 'E', check: null }, [extra('other', 'beginner'), started])
    expect(recs[0].reason.kind).toBe('continue')
    expect(recs[0].lesson?.id).toBe(started.next?.id)
    expect(recs[1].course.id).toBe('other')
  })

  it('suggests a lesson for a check finding, after the started course', () => {
    const c = seedCourse()
    const recs = recommendCourses({ rank: 'E', check: check('noise-high') }, [c])
    expect(recs[0].reason).toEqual({ kind: 'check', finding: 'noise-high' })
    expect(recs[0].lesson?.id).toBe('lesson-room')
  })

  it('never repeats a lesson that is both next and a fix', () => {
    // 'lesson-room' is the next lesson of the started course and also the fix for noise.
    const c = seedCourse([SEED_LESSONS[0].id])
    const recs = recommendCourses({ rank: 'E', check: check('noise-high') }, [c])
    const ids = recs.map((r) => r.lesson?.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('leaves finished courses out and orders new ones by level', () => {
    const done = extra('done', 'beginner', 2)
    const adv = extra('adv', 'advanced')
    const beg = extra('beg', 'beginner')
    const mid = extra('mid', 'intermediate')
    expect(recommendCourses({ rank: 'E', check: null }, [done, adv, mid, beg]).map((r) => r.course.id)).toEqual(['beg', 'mid', 'adv'])
    expect(recommendCourses({ rank: 'A', check: null }, [done, adv, mid, beg]).map((r) => r.course.id)).toEqual(['adv', 'mid', 'beg'])
    expect(recommendCourses({ rank: 'C', check: null }, [beg, mid, adv])[0].reason.kind).toBe('level')
  })

  it('ignores empty courses and returns nothing for no courses', () => {
    expect(recommendCourses({ rank: 'E', check: null }, [])).toEqual([])
    expect(recommendCourses({ rank: 'E', check: null }, [extra('e', 'beginner', 0, 0)])).toEqual([])
  })

  it('maps ranks to levels', () => {
    expect(['E', 'D', 'C', 'B', 'A', 'S'].map((r) => targetLevel(r as never))).toEqual([
      'beginner', 'beginner', 'intermediate', 'intermediate', 'advanced', 'advanced'
    ])
  })
})

const game = (id: string, moods: Game['moods'], genres: string[], extra: Partial<Game> = {}): Game => ({
  id,
  name: id,
  genres,
  platforms: ['pc'],
  moods,
  difficulty: 2,
  session: 'medium',
  players: 'solo',
  why: { en: id },
  ...extra
})

const games: Game[] = [
  game('a', ['story'], ['RPG'], { metacritic: 90 }),
  game('b', ['story'], ['Adventure'], { metacritic: 88 }),
  game('c', ['action'], ['Shooter'], { metacritic: 85 }),
  game('d', ['horror'], ['Survival'], { metacritic: 80 }),
  game('e', ['chill'], ['Puzzle'], { metacritic: 70 })
]
const mark = (id: string, status: Mark['status']): Mark => ({ kind: 'game', id, status, at: '2026-12-01T00:00:00Z' })

describe('game feedback', () => {
  it('hides played and not-interested games but not wanted ones', () => {
    const hidden = hiddenGames([mark('a', 'played'), mark('b', 'not_interested'), mark('c', 'want')])
    expect([...hidden].sort()).toEqual(['a', 'b'])
  })

  it('lifts the traits of liked games and lowers the ones of disliked games, within bounds', () => {
    const likes = tasteOf(games, [mark('a', 'played')])
    const dislikes = tasteOf(games, [mark('c', 'not_interested')])
    expect(tasteAdjust(games[1], likes)).toBeGreaterThan(0) // b shares the story mood with a
    expect(tasteAdjust(games[3], likes)).toBe(0)
    expect(tasteAdjust(games[2], dislikes)).toBeLessThan(0)
    const many = tasteOf(games, Array.from({ length: 30 }, () => mark('a', 'want')))
    expect(tasteAdjust(games[0], many)).toBe(ADJUST_MAX)
    const none = tasteOf(games, [mark('a', 'not_interested'), mark('a', 'not_interested')])
    expect(tasteAdjust(games[0], none)).toBeGreaterThanOrEqual(ADJUST_MIN)
  })

  it('ignores marks on unknown games and on courses', () => {
    expect(tasteOf(games, [mark('zzz', 'played'), { kind: 'course', id: 'a', status: 'interested', at: '' }]).size).toBe(0)
  })
})

describe('recommendGames', () => {
  it('uses the wizard answers when there are some', () => {
    const r = recommendGames({ wizard: { ...EMPTY_PREFS, moods: ['horror'] }, marks: [] }, games, 3)
    expect(r.basis).toBe('prefs')
    expect(r.tryWizard).toBe(false)
    expect(r.items[0].game.id).toBe('d')
    expect(r.items[0].fit).toBeGreaterThan(0)
  })

  it('without answers gives a varied general pick and suggests the wizard', () => {
    const r = recommendGames({ wizard: null, marks: [] }, games, 3)
    expect(r.basis).toBe('mix')
    expect(r.tryWizard).toBe(true)
    expect(r.items.map((i) => i.game.id)).toEqual(['a', 'c', 'd']) // b shares a's mood and waits
  })

  it('does not suggest played or not-interested games again', () => {
    const r = recommendGames({ wizard: null, marks: [mark('a', 'played'), mark('c', 'not_interested')] }, games, 5)
    expect(r.items.map((i) => i.game.id)).not.toContain('a')
    expect(r.items.map((i) => i.game.id)).not.toContain('c')
    const w = recommendGames({ wizard: { ...EMPTY_PREFS, moods: ['story'] }, marks: [mark('a', 'played')] }, games, 5)
    expect(w.items.map((i) => i.game.id)).not.toContain('a')
  })

  it('lets a liked trait lift a game over an equal one', () => {
    // Same wizard fit for a and b (both story); the member liked Adventure, so b goes first.
    const liked = [mark('x', 'played')]
    const pool = [...games, game('x', ['chill'], ['Adventure'])]
    const r = recommendGames({ wizard: { ...EMPTY_PREFS, moods: ['story'] }, marks: liked }, pool, 2)
    expect(r.items[0].game.id).toBe('b')
  })

  it('falls back to a general pick when the wizard filter leaves nothing', () => {
    const r = recommendGames({ wizard: { ...EMPTY_PREFS, platforms: ['xbox'] }, marks: [] }, games, 2)
    expect(r.basis).toBe('mix')
    expect(r.items).toHaveLength(2)
  })

  it('returns an empty list when every game is hidden', () => {
    const marks = games.map((g) => mark(g.id, 'played'))
    expect(recommendGames({ wizard: null, marks }, games).items).toEqual([])
  })
})
