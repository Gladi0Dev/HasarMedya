import { describe, expect, it } from 'vitest'
import { levelFromXp, levelProgress, rankFromLevel, xpForLevel } from './level'

describe('levelFromXp', () => {
  it('starts at level 1', () => {
    expect(levelFromXp(0)).toBe(1)
  })
  it('treats negative, NaN and infinite input as zero', () => {
    expect(levelFromXp(-50)).toBe(1)
    expect(levelFromXp(NaN)).toBe(1)
    expect(levelFromXp(Infinity)).toBe(1)
    expect(levelFromXp(-Infinity)).toBe(1)
  })
  it('changes level exactly at the boundaries', () => {
    expect(levelFromXp(9)).toBe(1)
    expect(levelFromXp(10)).toBe(2)
    expect(levelFromXp(39)).toBe(2)
    expect(levelFromXp(40)).toBe(3)
    expect(levelFromXp(159)).toBe(4)
    expect(levelFromXp(160)).toBe(5)
  })
  it('floors fractional XP', () => {
    expect(levelFromXp(9.9)).toBe(1)
  })
  it('puts one 270 XP course at level 6, rank D', () => {
    expect(levelFromXp(270)).toBe(6)
    expect(rankFromLevel(levelFromXp(270))).toBe('D')
  })
})

describe('xpForLevel', () => {
  it('is the inverse of levelFromXp', () => {
    for (let level = 1; level <= 100; level++) {
      const xp = xpForLevel(level)
      expect(levelFromXp(xp)).toBe(level)
      if (level > 1) expect(levelFromXp(xp - 1)).toBe(level - 1)
    }
  })
  it('clamps levels below 1', () => {
    expect(xpForLevel(0)).toBe(0)
    expect(xpForLevel(-3)).toBe(0)
  })
})

describe('levelProgress', () => {
  it('has current below needed and current 0 on a boundary', () => {
    for (const xp of [0, 1, 9, 10, 39, 40, 270, 1000, 12345]) {
      const p = levelProgress(xp)
      expect(p.current).toBeGreaterThanOrEqual(0)
      expect(p.current).toBeLessThan(p.needed)
    }
    expect(levelProgress(10)).toEqual({ level: 2, current: 0, needed: 30 })
    expect(levelProgress(0)).toEqual({ level: 1, current: 0, needed: 10 })
    expect(levelProgress(39).current).toBe(29)
  })
  it('survives invalid XP', () => {
    expect(levelProgress(NaN)).toEqual({ level: 1, current: 0, needed: 10 })
  })
})

describe('rankFromLevel', () => {
  it('switches rank at the documented floors', () => {
    expect(rankFromLevel(1)).toBe('E')
    expect(rankFromLevel(4)).toBe('E')
    expect(rankFromLevel(5)).toBe('D')
    expect(rankFromLevel(9)).toBe('D')
    expect(rankFromLevel(10)).toBe('C')
    expect(rankFromLevel(17)).toBe('C')
    expect(rankFromLevel(18)).toBe('B')
    expect(rankFromLevel(27)).toBe('B')
    expect(rankFromLevel(28)).toBe('A')
    expect(rankFromLevel(39)).toBe('A')
    expect(rankFromLevel(40)).toBe('S')
    expect(rankFromLevel(500)).toBe('S')
  })
  it('falls back to E for level 0 or below', () => {
    expect(rankFromLevel(0)).toBe('E')
    expect(rankFromLevel(-5)).toBe('E')
  })
})
