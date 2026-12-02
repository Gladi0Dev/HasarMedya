import { type Difficulty, type Game, type Mood, type Platform, type Session, SESSIONS } from '../../content/types'

export interface WizardAnswers {
  platforms: Platform[]
  moods: Mood[]
  session: Session | null
  difficulty: Difficulty | null
  players: 'solo' | 'group' | 'any' | null
  turkish: 'required' | 'any' | null
}

export type MatchReason =
  | { kind: 'moods'; moods: Mood[] }
  | { kind: 'session'; session: Session }
  | { kind: 'difficulty'; difficulty: Difficulty }
  | { kind: 'group' }
  | { kind: 'dub' }

export interface Match {
  game: Game
  /** 0–100 */
  score: number
  reasons: MatchReason[]
}

/**
 * Scoring, out of 100:
 *   mood 40, session length 20, difficulty 20, player count 20.
 * Platform is a hard filter: a game on none of the chosen platforms is dropped.
 * With Turkish "required", games without a dub or subtitles are dropped.
 * Reasons are returned as data so the UI can phrase them in any language.
 */
export function matchGames(games: Game[], a: WizardAnswers, limit = 3): Match[] {
  const pool = games.filter((g) => {
    if (a.platforms.length && !g.platforms.some((p) => a.platforms.includes(p))) return false
    if (a.turkish === 'required' && !(g.turkish === 'dub' || g.turkish === 'subtitles')) return false
    return true
  })

  const scored = pool.map((game): Match => {
    let score = 0
    const reasons: MatchReason[] = []

    const shared = game.moods.filter((m) => a.moods.includes(m))
    if (a.moods.length === 0) {
      score += 40
    } else if (shared.length) {
      score += Math.min(40, (shared.length / Math.min(a.moods.length, 2)) * 40)
      reasons.push({ kind: 'moods', moods: shared })
    }

    if (a.session) {
      const diff = Math.abs(SESSIONS.indexOf(a.session) - SESSIONS.indexOf(game.session))
      if (diff === 0) {
        score += 20
        reasons.push({ kind: 'session', session: a.session })
      } else if (diff === 1) {
        score += 8
      }
    } else {
      score += 20
    }

    if (a.difficulty) {
      const diff = Math.abs(a.difficulty - game.difficulty)
      if (diff === 0) {
        score += 20
        reasons.push({ kind: 'difficulty', difficulty: game.difficulty })
      } else if (diff === 1) {
        score += 8
      }
    } else {
      score += 20
    }

    if (!a.players || a.players === 'any') {
      score += 20
    } else if (a.players === 'solo' && game.players !== 'group') {
      score += 20
    } else if (a.players === 'group' && game.players !== 'solo') {
      score += 20
      reasons.push({ kind: 'group' })
    }

    if (a.turkish === 'required' && game.turkish === 'dub') reasons.push({ kind: 'dub' })

    return { game, score: Math.round(score), reasons }
  })

  return scored.sort((x, y) => y.score - x.score || x.game.name.localeCompare(y.game.name)).slice(0, limit)
}
