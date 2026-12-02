// Browser storage can be missing or throw (private windows, blocked site data),
// so every access goes through these helpers and falls back quietly.

const PREFIX = 'hasar:'

function read<T>(store: () => Storage, key: string, fallback: T): T {
  try {
    const raw = store().getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function write<T>(store: () => Storage, key: string, value: T): void {
  try {
    if (value === null || value === undefined) store().removeItem(PREFIX + key)
    else store().setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage unavailable: the app keeps working with in-memory state.
  }
}

export const local = {
  get: <T,>(key: string, fallback: T) => read(() => window.localStorage, key, fallback),
  set: <T,>(key: string, value: T) => write(() => window.localStorage, key, value)
}

export const session = {
  get: <T,>(key: string, fallback: T) => read(() => window.sessionStorage, key, fallback),
  set: <T,>(key: string, value: T) => write(() => window.sessionStorage, key, value)
}
