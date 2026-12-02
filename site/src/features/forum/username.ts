import { LIMITS } from './limits'
import { ForumError } from './types'

// Choosing a new username. New e-mail accounts start as crew_<8> (their address
// is never used for a public name), so members need a way to pick their own.

/** Names that would look like the crew or the system speaking. Compared without case. */
export const RESERVED_NAMES = [
  'admin',
  'administrator',
  'moderator',
  'mod',
  'hasar',
  'hasarmedya',
  'hasaracademy',
  'eva',
  'kael',
  'system',
  'sistem',
  'support',
  'destek',
  'former-member'
]

/**
 * Trims and checks a wished-for username; returns it or throws a ForumError.
 * The rules are the stricter of the forum's limits and the database's check:
 * 3-24 characters, ASCII letters, digits, "_", "." and "-".
 */
export function checkUsername(raw: string): string {
  const name = raw.trim()
  if (name.length < LIMITS.nameMin) throw new ForumError('name-short', LIMITS.nameMin)
  if (name.length > LIMITS.nameMax) throw new ForumError('name-long', LIMITS.nameMax)
  if (!/^[A-Za-z0-9_.-]+$/.test(name)) throw new ForumError('name-chars')
  if (RESERVED_NAMES.includes(name.toLowerCase())) throw new ForumError('name-taken')
  return name
}
