import { describe, expect, it } from 'vitest'
import { dayOfIso, mergeEvents, questStatus } from './quests'
import type { XpEvent } from './types'

const ev = (kind: XpEvent['kind'], ref: string, at: string): XpEvent => ({ kind, ref, amount: 1, at })
const TODAY = '2026-12-01'

describe('questStatus', () => {
  it('marks nothing done without events', () => {
    const q = questStatus([], TODAY, true)
    expect(q.map((x) => x.id)).toEqual(['daily', 'trivia', 'wizard', 'check', 'reply', 'lesson'])
    expect(q.every((x) => !x.done)).toBe(true)
  })

  it('matches day-keyed kinds by ref', () => {
    const q = questStatus(
      [ev('daily', TODAY, '2026-12-01T08:00:00Z'), ev('trivia', '2026-11-30', '2026-12-01T09:00:00Z')],
      TODAY,
      true
    )
    expect(q.find((x) => x.id === 'daily')?.done).toBe(true)
    expect(q.find((x) => x.id === 'trivia')?.done).toBe(false)
  })

  it('matches replies and lessons by the day they happened (UTC)', () => {
    const q = questStatus(
      [ev('reply', 'p1', '2026-12-01T10:00:00Z'), ev('lesson', 'l1', '2026-11-30T23:59:00Z')],
      TODAY,
      true
    )
    expect(q.find((x) => x.id === 'reply')?.done).toBe(true)
    expect(q.find((x) => x.id === 'lesson')?.done).toBe(false)
  })

  it('carries the xp values and links', () => {
    const q = questStatus([], TODAY, true)
    expect(q.find((x) => x.id === 'lesson')?.xp).toBe(20)
    expect(q.find((x) => x.id === 'daily')?.to).toBeNull()
    expect(q.find((x) => x.id === 'trivia')?.to).toBe('/trivia')
  })
})

describe('helpers', () => {
  it('dayOfIso gives UTC days and tolerates garbage', () => {
    expect(dayOfIso('2026-12-01T23:30:00Z', true)).toBe('2026-12-01')
    expect(dayOfIso('x', true)).toBe('')
  })
  it('mergeEvents keeps one copy of each (kind, ref)', () => {
    const a = ev('daily', TODAY, '2026-12-01T08:00:00Z')
    expect(mergeEvents([a], [a, ev('trivia', TODAY, 'x')], undefined)).toHaveLength(2)
  })
})
