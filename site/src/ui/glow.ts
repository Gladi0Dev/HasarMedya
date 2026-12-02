import type { PointerEvent } from 'react'

// A cheap cursor glow. Arwes' Illuminator listens to every mouse move on the
// whole document for each instance and measures layout each time; with a
// dozen buttons on screen that is what made hovering feel sticky.
// This one only runs while the pointer is over the element itself, and writes
// two CSS variables that a `.glow` background reads.

export function trackGlow(event: PointerEvent<HTMLElement>): void {
  if (event.pointerType !== 'mouse') return
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--glow-x', `${event.clientX - rect.left}px`)
  el.style.setProperty('--glow-y', `${event.clientY - rect.top}px`)
}
