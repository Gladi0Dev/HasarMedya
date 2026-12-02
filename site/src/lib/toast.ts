import { useSyncExternalStore } from 'react'

// Station transmissions: short messages that appear bottom-right and fade out.

export interface Toast {
  id: number
  tone: 'info' | 'error' | 'level'
  text: string
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => fn())
}

export function showToast(text: string, tone: Toast['tone'] = 'info', ms = 4200): void {
  const toast = { id: nextId++, tone, text }
  toasts = [...toasts, toast]
  emit()
  window.setTimeout(() => dismissToast(toast.id), ms)
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => toasts,
    () => toasts
  )
}
