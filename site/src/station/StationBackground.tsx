import { Animator, Dots, GridLines, MovingLines } from '@arwes/react'

import { usePreferences } from '../lib/preferences'

/** The painted view behind the hull grid. Missing file: the plain gradient shows. */
const BACKDROP = `${import.meta.env.BASE_URL}media/bg/station.webp`

/** Backdrop, hull grid, rivet dots, and slow data streams drifting across the bulkhead. */
export function StationBackground() {
  const { motion } = usePreferences()
  return (
    <div className="station-bg" aria-hidden="true">
      <div className="station-bg__image" style={{ backgroundImage: `url("${BACKDROP}")` }} />
      <Animator duration={{ enter: 1.2 }}>
        <GridLines lineColor="rgba(111, 227, 232, 0.045)" distance={48} />
      </Animator>
      <Animator duration={{ enter: 1.6 }}>
        <Dots color="rgba(111, 227, 232, 0.12)" distance={48} size={2} originInverted />
      </Animator>
      {motion && (
        <Animator duration={{ enter: 1, interval: 9 }}>
          <MovingLines lineColor="rgba(111, 227, 232, 0.06)" distance={48} sets={18} />
        </Animator>
      )}
      <div className="station-bg__scan" />
      <div className="station-bg__vignette" />
    </div>
  )
}
