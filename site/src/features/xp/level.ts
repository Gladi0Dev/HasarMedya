/**
 * Level and rank from experience points. Pure functions, no browser or React.
 *
 * The curve is a square root: each level costs a little more than the one before.
 * LEVEL_DIVISOR sets how fast it climbs; 10 puts one finished course (about 380 XP) near level 7.
 */
export const LEVEL_DIVISOR = 10

export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S'

/** The first level of each rank, highest first. */
export const RANK_FLOORS: ReadonlyArray<readonly [Rank, number]> = [
  ['S', 40],
  ['A', 28],
  ['B', 18],
  ['C', 10],
  ['D', 5],
  ['E', 1]
]

const clean = (xp: number): number => (Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0)

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(clean(xp) / LEVEL_DIVISOR)) + 1
}

/** Total XP needed to reach a level. */
export function xpForLevel(level: number): number {
  const steps = Math.max(1, Math.floor(level)) - 1
  return steps * steps * LEVEL_DIVISOR
}

/** Where the learner stands inside the current level: `current` of `needed` XP earned. */
export function levelProgress(xp: number): { level: number; current: number; needed: number } {
  const total = clean(xp)
  const level = levelFromXp(total)
  const floor = xpForLevel(level)
  return { level, current: total - floor, needed: xpForLevel(level + 1) - floor }
}

export function rankFromLevel(level: number): Rank {
  for (const [rank, floor] of RANK_FLOORS) if (level >= floor) return rank
  return 'E'
}
