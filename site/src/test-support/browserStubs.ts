// Test helper: a tiny in-memory `window.localStorage`, so modules that use src/lib/storage.ts
// can run in the Node test environment without jsdom.

export function installMemoryStorage(): { clear: () => void } {
  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => (data.has(k) ? (data.get(k) as string) : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear()
  }
  ;(globalThis as unknown as { window: unknown }).window = { localStorage: storage, sessionStorage: storage }
  return { clear: () => data.clear() }
}
