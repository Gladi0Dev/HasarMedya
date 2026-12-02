// The member's personal library: marks on games and courses.
// Pure types and helpers, no browser or React.

export type GameMark = 'want' | 'played' | 'not_interested'
export type CourseMark = 'interested'
export type MarkKind = 'game' | 'course'
export type MarkStatus = GameMark | CourseMark

export const GAME_MARKS: readonly GameMark[] = ['want', 'played', 'not_interested']

export interface Mark {
  kind: MarkKind
  id: string
  status: MarkStatus
  /** ISO time of the last change. */
  at: string
}

export const markKey = (kind: MarkKind, id: string) => `${kind}:${id}`

/** Whether a (kind, status) pair is one the table accepts. */
export function isValidMark(kind: unknown, status: unknown): kind is MarkKind {
  if (kind === 'game') return status === 'want' || status === 'played' || status === 'not_interested'
  if (kind === 'course') return status === 'interested'
  return false
}

/** Reads a stored list defensively: anything malformed is dropped. */
export function cleanMarks(raw: unknown): Mark[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: Mark[] = []
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue
    const { kind, id, status, at } = m as Record<string, unknown>
    if (!isValidMark(kind, status) || typeof id !== 'string' || !id || id.length > 120) continue
    const key = markKey(kind, id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ kind, id, status: status as MarkStatus, at: typeof at === 'string' ? at : '' })
  }
  return out
}

/** The list after setting (or, with null, clearing) one mark. */
export function applyMark(marks: Mark[], kind: MarkKind, id: string, status: MarkStatus | null, now: string): Mark[] {
  const rest = marks.filter((m) => !(m.kind === kind && m.id === id))
  return status === null ? rest : [...rest, { kind, id, status, at: now }]
}

/** The status a toggle button should set: pressing the same status again means "remove". */
export function toggled(current: MarkStatus | undefined, wanted: MarkStatus): MarkStatus | null {
  return current === wanted ? null : wanted
}

export function statusOf(marks: readonly Mark[], kind: MarkKind, id: string): MarkStatus | undefined {
  return marks.find((m) => m.kind === kind && m.id === id)?.status
}

/** Ids with a given status, newest first. */
export function idsWith(marks: readonly Mark[], kind: MarkKind, status: MarkStatus): string[] {
  return marks
    .filter((m) => m.kind === kind && m.status === status)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((m) => m.id)
}

/** Merges two lists; on a clash `winner` keeps its entry (the server wins when a local list moves up). */
export function mergeMarks(winner: Mark[], other: Mark[]): Mark[] {
  const keys = new Set(winner.map((m) => markKey(m.kind, m.id)))
  return [...winner, ...other.filter((m) => !keys.has(markKey(m.kind, m.id)))]
}
