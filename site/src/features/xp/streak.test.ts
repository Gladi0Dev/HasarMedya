import { describe, expect, it } from 'vitest'
import { daysToStreakAward, lastDays, shiftDay, streakFromDays, streakFromEvents } from './streak'

describe('shiftDay', () => {
  it('moves across month and year ends', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
  })
  it('leaves a malformed day alone', () => {
    expect(shiftDay('nope', 1)).toBe('nope')
  })
})

describe('lastDays', () => {
  it('lists n days ending today, oldest first', () => {
    expect(lastDays('2026-12-01', 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01'])
  })
})

describe('streakFromDays', () => {
  it('is empty without visits', () => {
    expect(streakFromDays([], '2026-12-01')).toEqual({ count: 0, doneToday: false })
  })
  it('counts consecutive days ending today', () => {
    expect(streakFromDays(['2026-12-01', '2026-11-30', '2026-11-29'], '2026-12-01')).toEqual({
      count: 3,
      doneToday: true
    })
  })
  it('keeps a run that ends yesterday alive', () => {
    expect(streakFromDays(['2026-11-30', '2026-11-29'], '2026-12-01')).toEqual({ count: 2, doneToday: false })
  })
  it('breaks on a gap and ignores order and duplicates', () => {
    expect(streakFromDays(['2026-11-28', '2026-12-01', '2026-11-30', '2026-12-01'], '2026-12-01').count).toBe(2)
  })
  it('is zero when the last visit is older than yesterday', () => {
    expect(streakFromDays(['2026-11-29'], '2026-12-01').count).toBe(0)
  })
})

describe('streakFromEvents', () => {
  it('uses only daily events', () => {
    const ev = [
      { kind: 'daily' as const, ref: '2026-12-01' },
      { kind: 'trivia' as const, ref: '2026-11-30' }
    ]
    expect(streakFromEvents(ev, '2026-12-01').count).toBe(1)
  })
})

describe('daysToStreakAward', () => {
  it('counts down to the next multiple of seven', () => {
    expect(daysToStreakAward(0)).toBe(7)
    expect(daysToStreakAward(3)).toBe(4)
    expect(daysToStreakAward(6)).toBe(1)
    expect(daysToStreakAward(7)).toBe(7)
  })
})
