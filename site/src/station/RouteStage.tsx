import { type ReactNode, useEffect, useState } from 'react'
import { Animator } from '@arwes/react'

import { usePreferences } from '../lib/preferences'

const EXIT_MS = 240

interface RouteStageProps {
  path: string
  render: (path: string) => ReactNode
  /** Paths with the same stage key swap instantly (e.g. tabs inside one page). */
  stageKey?: (path: string) => string
}

/**
 * Plays the current page's exit animation before the next page enters,
 * instead of swapping content in a single frame.
 */
export function RouteStage({ path, render, stageKey = (p) => p }: RouteStageProps) {
  const { motion } = usePreferences()
  const [shown, setShown] = useState(path)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (path === shown) {
      setLeaving(false)
      return
    }
    const swap = () => {
      setShown(path)
      setLeaving(false)
      window.scrollTo(0, 0)
    }
    if (stageKey(path) === stageKey(shown)) {
      setShown(path)
      return
    }
    if (!motion) {
      swap()
      return
    }
    setLeaving(true)
    const id = window.setTimeout(swap, EXIT_MS)
    return () => window.clearTimeout(id)
  }, [path, shown, motion])

  return (
    <Animator key={stageKey(shown)} active={!leaving} combine manager="stagger">
      {render(shown)}
    </Animator>
  )
}
