import { useEffect, useMemo, useState } from 'react'

import { useT } from '../i18n'

const pad = (n: number) => String(n).padStart(2, '0')

/** The visitor's own time zone as a short label, e.g. "GMT+3" or "CET". */
function zoneLabel(locale: string): string {
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZoneName: 'short' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')
    return part?.value ?? ''
  } catch {
    return ''
  }
}

/** Local time of the visitor's machine. Only this component re-renders every second. */
export function Clock() {
  const t = useT()
  const [now, setNow] = useState(() => new Date())
  // Recomputed each minute so a daylight-saving change shows up without a reload.
  const minute = Math.floor(now.getTime() / 60000)
  const zone = useMemo(() => zoneLabel(t.locale), [t.locale, minute])
  const zoneName = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <time className="clock" dateTime={now.toISOString()} title={t.station.clock(zoneName)}>
      {pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}
      {zone && <span className="clock__zone">{zone}</span>}
    </time>
  )
}
