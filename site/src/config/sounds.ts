import type { BleepsProviderSettings } from '@arwes/react'

// Interface sounds live in public/sounds/. They were synthesized for this
// project; replace any of them by dropping a file with the same name in.
//
// None of them loop. A looping sound tied to an animation can outlive the
// animation that started it, which is how the "stuck sound" bug happened.

export type SoundName = 'click' | 'hover' | 'open' | 'close' | 'info' | 'error' | 'type'

const src = (name: string) => [
  { src: `sounds/${name}.webm`, type: 'audio/webm' },
  { src: `sounds/${name}.mp3`, type: 'audio/mpeg' }
]

export function soundSettings(volume: number): BleepsProviderSettings<SoundName> {
  return {
    master: { volume },
    categories: {
      background: { volume: 0.35 },
      transition: { volume: 0.5 },
      interaction: { volume: 0.7 },
      notification: { volume: 0.85 }
    },
    bleeps: {
      hover: { category: 'background', sources: src('hover') },
      type: { category: 'transition', sources: src('type') },
      click: { category: 'interaction', sources: src('click') },
      open: { category: 'interaction', sources: src('open') },
      close: { category: 'interaction', sources: src('close') },
      info: { category: 'notification', sources: src('info') },
      error: { category: 'notification', sources: src('error') }
    }
  }
}
