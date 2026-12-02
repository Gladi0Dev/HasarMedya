import type { Game } from '../../content/types'
import { type MatchReason, matchGames } from '../games/match'
import type { MemberSnapshot } from '../member/snapshot'
import { hasPrefs } from '../member/wizardPrefs'
import { hiddenGames, tasteAdjust, tasteOf } from './feedback'

// Game suggestions for a member. With wizard answers, the wizard's own scoring (match.ts) picks, then the
// member's marks nudge it (feedback.ts). Without answers, a varied general pick and a nudge to try the
// wizard. Pure.

export interface GameRec {
  game: Game
  /** Sort score: the wizard's fit (0-100) or the general score, plus the taste adjustment. */
  score: number
  /** The wizard's fit, only when the wizard answers were used. */
  fit?: number
  reasons: MatchReason[]
}

export interface GameRecs {
  items: GameRec[]
  /** 'prefs': the member's wizard answers decided; 'mix': a general selection. */
  basis: 'prefs' | 'mix'
  /** The member has no wizard answers yet: offer the wizard. */
  tryWizard: boolean
}

type Input = Pick<MemberSnapshot, 'wizard' | 'marks'>

export function recommendGames(snapshot: Input, games: readonly Game[], limit = 3): GameRecs {
  const hidden = hiddenGames(snapshot.marks)
  const pool = games.filter((g) => !hidden.has(g.id))
  const taste = tasteOf(games, snapshot.marks)

  if (hasPrefs(snapshot.wizard)) {
    const items = matchGames(pool, snapshot.wizard, pool.length)
      .map((m): GameRec => ({ game: m.game, fit: m.score, reasons: m.reasons, score: m.score + tasteAdjust(m.game, taste) }))
      .sort((a, b) => b.score - a.score || a.game.name.localeCompare(b.game.name))
      .slice(0, limit)
    if (items.length > 0) return { items, basis: 'prefs', tryWizard: false }
  }

  // A general pick: good reviews first, taste on top, and no two picks with the same main mood while others remain.
  const left = pool
    .map((game) => ({ game, score: (game.metacritic ?? 60) / 2 + tasteAdjust(game, taste) }))
    .sort((a, b) => b.score - a.score || a.game.name.localeCompare(b.game.name))
  const items: GameRec[] = []
  const moods = new Set<string>()
  while (items.length < limit && left.length > 0) {
    let i = left.findIndex((x) => !x.game.moods[0] || !moods.has(x.game.moods[0]))
    if (i < 0) i = 0
    const [x] = left.splice(i, 1)
    if (x.game.moods[0]) moods.add(x.game.moods[0])
    items.push({ game: x.game, score: x.score, reasons: [] })
  }
  return { items, basis: 'mix', tryWizard: !hasPrefs(snapshot.wizard) }
}
