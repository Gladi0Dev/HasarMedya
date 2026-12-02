import { useEffect, useState } from 'react'
import { Animator, Text, cx } from '@arwes/react'

import { useT } from '../i18n'
import { Frame } from '../ui/Frame'

const LINE_GAP = 360
const HOLD = 700
const EXIT = 450

/**
 * The docking sequence shown once per visit. Click, any key, or "Skip" ends it.
 * Calls onDone when the overlay has faded out.
 */
export function BootSequence({ onDone }: { onDone: () => void }) {
  const t = useT()
  const lines = t.station.boot.lines
  const [shown, setShown] = useState(0)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (leaving) return
    const delay = shown === 0 ? 650 : shown <= lines.length ? LINE_GAP : HOLD
    const id = window.setTimeout(() => {
      if (shown <= lines.length) setShown((n) => n + 1)
      else setLeaving(true)
    }, delay)
    return () => window.clearTimeout(id)
  }, [shown, leaving, lines.length])

  useEffect(() => {
    if (!leaving) return
    const id = window.setTimeout(onDone, EXIT)
    return () => window.clearTimeout(id)
  }, [leaving, onDone])

  useEffect(() => {
    const skip = () => setLeaving(true)
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [])

  return (
    <div className={cx('boot', leaving && 'is-leaving')} onClick={() => setLeaving(true)} role="presentation">
      <Animator root active={!leaving} combine manager="sequence" duration={{ enter: 0.5, exit: 0.3 }}>
        <div className="boot__panel">
          <Animator>
            <Frame kind="kranox" />
          </Animator>
          <Animator>
            <Text as="p" manager="decipher" className="boot__title">
              {t.station.boot.title}
            </Text>
          </Animator>
          <ol className="boot__lines">
            {lines.map((line, i) => (
              <li key={line} className={cx('boot__line', i < shown && 'is-on')}>
                <span>{line}</span>
                <span className="boot__dots" />
                <span className="boot__ok">{t.station.boot.ok}</span>
              </li>
            ))}
          </ol>
          <p className={cx('boot__welcome', shown > lines.length && 'is-on')}>{t.station.boot.welcome}</p>
        </div>
      </Animator>
      <button type="button" className="boot__skip" onClick={() => setLeaving(true)}>
        {t.station.boot.skip}
      </button>
    </div>
  )
}
