import { useEffect, useRef } from 'react'

import { useT } from '../i18n'

/**
 * Side rails on wide screens. The left one is a depth gauge that follows the
 * scroll position; the right one names the current sector of the station.
 * Scroll updates write straight to the DOM, so scrolling never re-renders React.
 */
export function Rails({ sector }: { sector: string }) {
  const t = useT()
  const gaugeRef = useRef<HTMLDivElement>(null)
  const readoutRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      gaugeRef.current?.style.setProperty('--depth', String(p))
      if (readoutRef.current) readoutRef.current.textContent = String(Math.round(p * 100)).padStart(3, '0')
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    const observer = new ResizeObserver(onScroll)
    observer.observe(document.body)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      observer.disconnect()
    }
  }, [])

  return (
    <div className="rails" aria-hidden="true">
      <div className="rail rail--left" ref={gaugeRef}>
        <span className="rail__label">{t.station.depth}</span>
        <div className="rail__track">
          <span className="rail__marker" />
        </div>
        <span className="rail__readout" ref={readoutRef}>
          000
        </span>
      </div>
      <div className="rail rail--right">
        <span className="rail__label">{t.station.signal}</span>
        <div className="rail__track rail__track--plain">
          <span className="rail__blip" />
        </div>
        <span className="rail__sector">{sector}</span>
      </div>
    </div>
  )
}
