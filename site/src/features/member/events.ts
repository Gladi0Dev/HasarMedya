// A tiny signal for "something the member snapshot reads changed in this browser" (a finished check, new
// wizard answers). Storage events only reach other tabs, so the same tab needs its own.

const NAME = 'hasar:member-changed'

export function notifyMember(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NAME))
}

export function onMemberChange(fn: () => void): () => void {
  window.addEventListener(NAME, fn)
  return () => window.removeEventListener(NAME, fn)
}
