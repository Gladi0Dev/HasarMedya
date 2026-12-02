import type { Profile } from '../forum/types'

// "Back from Discord and signed in": the forum layer reports it, the app shell
// shows a message and returns to the page the sign-in started on.

type Handler = (me: Profile, route: string) => void

let handler: Handler | null = null
let pending: [Profile, string] | null = null

export function onSignInComplete(fn: Handler): () => void {
  handler = fn
  if (pending) {
    fn(...pending)
    pending = null
  }
  return () => {
    if (handler === fn) handler = null
  }
}

export function completeSignIn(me: Profile, route: string): void {
  if (handler) handler(me, route)
  else pending = [me, route]
}

// "Open the crew panel" from anywhere (the profile page's settings button).
// The app shell owns the panel's state and listens here.

const openers = new Set<() => void>()

export function onOpenCrewPanel(fn: () => void): () => void {
  openers.add(fn)
  return () => {
    openers.delete(fn)
  }
}

export function openCrewPanel(): void {
  openers.forEach((fn) => fn())
}
