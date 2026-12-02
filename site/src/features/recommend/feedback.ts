import type { Game } from '../../content/types'
import type { Mark } from '../library/types'

// What "I played it", "I want to play it" and "not interested" do to game suggestions. Pure.
//
//  - A game marked "played" or "not interested" is not suggested again.
//  - Every mood and genre of a game the member played or wants to play counts +1; of one they were not
//    interested in, -1. A game's score moves by twice the sum of its traits, kept small (between
//    ADJUST_MIN and ADJUST_MAX) so taste nudges the order and never overrules the wizard's answers.

export const ADJUST_MIN = -10
export const ADJUST_MAX = 12

export type Taste = Map<string, number>

const traits = (g: Game): string[] => [...g.moods.map((m) => `mood:${m}`), ...g.genres.map((x) => `genre:${x.toLowerCase()}`)]

/** Counts per mood and genre from the member's game marks. Marks on games that no longer exist are ignored. */
export function tasteOf(games: readonly Game[], marks: readonly Mark[]): Taste {
  const taste: Taste = new Map()
  const byId = new Map(games.map((g) => [g.id, g]))
  for (const m of marks) {
    if (m.kind !== 'game') continue
    const game = byId.get(m.id)
    if (!game) continue
    const delta = m.status === 'not_interested' ? -1 : m.status === 'played' || m.status === 'want' ? 1 : 0
    if (delta === 0) continue
    for (const t of traits(game)) taste.set(t, (taste.get(t) ?? 0) + delta)
  }
  return taste
}

/** The score change for one game, from the member's taste. */
export function tasteAdjust(game: Game, taste: Taste): number {
  let sum = 0
  for (const t of traits(game)) sum += taste.get(t) ?? 0
  return Math.max(ADJUST_MIN, Math.min(ADJUST_MAX, sum * 2))
}

/** Ids of games that must not be suggested again. */
export function hiddenGames(marks: readonly Mark[]): Set<string> {
  return new Set(marks.filter((m) => m.kind === 'game' && (m.status === 'played' || m.status === 'not_interested')).map((m) => m.id))
}
