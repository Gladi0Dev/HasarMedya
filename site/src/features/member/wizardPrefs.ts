import { MOODS, PLATFORMS, SESSIONS } from '../../content/types'
import { local } from '../../lib/storage'
import type { WizardAnswers } from '../games/match'
import { notifyMember } from './events'

// The game wizard's last answers, kept in this browser (key `hasar:wizard-prefs`). They only steer
// the member's own game suggestions; they never go to a server.

const KEY = 'wizard-prefs'

export const EMPTY_PREFS: WizardAnswers = { platforms: [], moods: [], session: null, difficulty: null, players: null, turkish: null }

/** Cleans a stored value into valid answers; null when nothing was answered at all. */
export function sanitizePrefs(raw: unknown): WizardAnswers | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const list = <T extends string>(v: unknown, allowed: readonly T[], max: number): T[] =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is T => allowed.includes(x as T)))].slice(0, max) : []
  const prefs: WizardAnswers = {
    platforms: list(r.platforms, PLATFORMS, 5),
    moods: list(r.moods, MOODS, 2),
    session: SESSIONS.includes(r.session as never) ? (r.session as WizardAnswers['session']) : null,
    difficulty: r.difficulty === 1 || r.difficulty === 2 || r.difficulty === 3 ? r.difficulty : null,
    players: r.players === 'solo' || r.players === 'group' || r.players === 'any' ? r.players : null,
    turkish: r.turkish === 'required' || r.turkish === 'any' ? r.turkish : null
  }
  return hasPrefs(prefs) ? prefs : null
}

/** True when at least one question was answered. */
export function hasPrefs(p: WizardAnswers | null | undefined): p is WizardAnswers {
  return !!p && (p.platforms.length > 0 || p.moods.length > 0 || p.session !== null || p.difficulty !== null || p.players !== null || p.turkish !== null)
}

export function saveWizardPrefs(answers: WizardAnswers): void {
  local.set(KEY, sanitizePrefs(answers))
  notifyMember()
}

export function loadWizardPrefs(): WizardAnswers | null {
  return sanitizePrefs(local.get<unknown>(KEY, null))
}
