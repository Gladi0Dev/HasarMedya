import { type ReactNode, createContext, useContext, useMemo, useState } from 'react'
import { local } from './storage'

interface Preferences {
  sound: boolean
  volume: number
  motion: boolean
  setSound: (on: boolean) => void
  setVolume: (value: number) => void
  setMotion: (on: boolean) => void
}

const PreferencesContext = createContext<Preferences | null>(null)

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  // Sound starts off: browsers block audio before the first interaction anyway,
  // and an interface that beeps uninvited loses visitors fast.
  const [sound, setSoundState] = useState(() => local.get('sound', false))
  const [volume, setVolumeState] = useState(() => local.get('volume', 0.6))
  const [motion, setMotionState] = useState(() => local.get('motion', !prefersReducedMotion()))

  const value = useMemo<Preferences>(
    () => ({
      sound,
      volume,
      motion,
      setSound: (on) => {
        setSoundState(on)
        local.set('sound', on)
      },
      setVolume: (v) => {
        const clamped = Math.min(1, Math.max(0, v))
        setVolumeState(clamped)
        local.set('volume', clamped)
      },
      setMotion: (on) => {
        setMotionState(on)
        local.set('motion', on)
      }
    }),
    [sound, volume, motion]
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): Preferences {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences must be used inside <PreferencesProvider>')
  return ctx
}
