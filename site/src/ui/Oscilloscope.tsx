import { type MutableRefObject, useEffect, useRef, useState } from 'react'
import { useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { useT } from '../i18n'
import { usePreferences } from '../lib/preferences'

// Length of the repeating "speech" pattern, in CSS pixels.
const PERIOD = 2400
// How fast the signal drifts left, in px per millisecond.
const DRIFT = 0.022
// Points along the trace; the curve is smoothed between them.
const STEP = 3
// A pointer that only passes over the wave doesn't start the charge.
const HOLD_GRACE = 350

/**
 * A speech-shaped envelope: syllables rise and fall in words, with silences
 * between words. Seeded, so it looks the same on every visit.
 */
function buildEnvelope(): Float32Array {
  let seed = 7
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const syllables: Array<[number, number, number]> = []
  let x = 0
  while (x < PERIOD) {
    const word = 2 + Math.floor(rand() * 3)
    for (let i = 0; i < word && x < PERIOD; i++) {
      const width = 26 + rand() * 34
      syllables.push([x + width / 2, width, 0.35 + rand() * 0.65])
      x += width + 6
    }
    x += 24 + rand() * 40
  }
  const env = new Float32Array(PERIOD)
  for (let px = 0; px < PERIOD; px++) {
    let v = 0.04
    for (const [c, w, a] of syllables) {
      // Distance on a loop, so the pattern wraps without a seam.
      let d = Math.abs(px - c)
      d = Math.min(d, PERIOD - d) / (w / 2)
      if (d < 4) v += a * Math.exp(-d * d * 1.4)
    }
    env[px] = Math.min(v, 1)
  }
  return env
}

/** Envelope value at a fractional position, linearly interpolated (no stair steps). */
function envelopeAt(env: Float32Array, x: number): number {
  const p = ((x % PERIOD) + PERIOD) % PERIOD
  const i = Math.floor(p)
  const f = p - i
  return env[i] * (1 - f) + env[(i + 1) % PERIOD] * f
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

interface OscilloscopeProps {
  /** With an audio file, the scope becomes a player for it. */
  src: string | null
  /** Loudness (0–1) of a voice playing elsewhere; the wave follows it. null when silent. */
  level?: MutableRefObject<number | null>
  /** Rest the pointer on the wave this long (ms) to call onHold. */
  holdMs?: number
  onHold?: () => void
  /** Turns the hold off, e.g. while the voice window is open. */
  holdDisabled?: boolean
}

export function Oscilloscope({ src, level, holdMs = 3000, onHold, holdDisabled }: OscilloscopeProps) {
  const t = useT()
  const { motion } = usePreferences()
  const bleeps = useBleeps<SoundName>()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const chargeRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<number | null>(null)
  const progressRef = useRef(0)
  const holdStartRef = useRef<number | null>(null)
  const heldRef = useRef(false)
  const wakeRef = useRef<() => void>(() => {})
  const onHoldRef = useRef(onHold)
  const [playing, setPlaying] = useState(false)
  onHoldRef.current = onHold

  const canHold = Boolean(onHold) && !holdDisabled
  const canHoldRef = useRef(canHold)
  canHoldRef.current = canHold

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const envelope = buildEnvelope()
    const startedAt = performance.now()
    let width = 0
    let height = 0
    let raf = 0
    let onScreen = true
    let boostX = 0
    let boost = 0
    let charge = 0
    let live = 0

    const draw = (now: number) => {
      const elapsed = motion ? now - startedAt : 0
      const reveal = motion ? easeOutCubic(Math.min(1, elapsed / 1300)) : 1
      const shift = motion ? elapsed * DRIFT : 0
      const mid = height / 2
      const amp = height / 2 - 10

      // Ease the cursor swell toward its target so it never jumps.
      const target = pointerRef.current
      if (target !== null) {
        boostX += (target - boostX) * 0.12
        boost += (1 - boost) * 0.08
      } else {
        boost += (0 - boost) * 0.06
      }

      // Holding the pointer on the wave charges a channel.
      const holdStart = holdStartRef.current
      if (holdStart !== null && canHoldRef.current) {
        const goal = Math.min(1, Math.max(0, (now - holdStart - HOLD_GRACE) / holdMs))
        charge = goal
        if (goal >= 1) {
          holdStartRef.current = null
          heldRef.current = true
          charge = 0
          onHoldRef.current?.()
        }
      } else {
        charge += (0 - charge) * 0.2
      }
      const label = chargeRef.current
      if (label) {
        label.style.setProperty('--charge', charge.toFixed(3))
        label.dataset.active = charge > 0.01 ? 'true' : 'false'
      }

      // A voice playing elsewhere drives the amplitude.
      const liveTarget = level?.current ?? null
      live += ((liveTarget ?? 0) - live) * (liveTarget === null ? 0.08 : 0.25)
      const speaking = liveTarget !== null || live > 0.01

      ctx.clearRect(0, 0, width, height)

      ctx.setLineDash([2, 7])
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(111, 227, 232, 0.28)'
      ctx.beginPath()
      ctx.moveTo(0, mid)
      ctx.lineTo(width, mid)
      ctx.stroke()
      ctx.setLineDash([])

      // The channel opening: a bright line fills along the middle.
      if (charge > 0.01) {
        ctx.lineWidth = 2
        ctx.strokeStyle = `rgba(111, 227, 232, ${0.35 + charge * 0.5})`
        ctx.beginPath()
        ctx.moveTo(0, mid)
        ctx.lineTo(width * charge, mid)
        ctx.stroke()
      }

      const maxX = width * reveal
      const phase = motion ? elapsed * 0.0012 : 0
      const points: Array<[number, number]> = []
      for (let x = 0; x <= maxX + STEP; x += STEP) {
        const px = Math.min(x, maxX)
        const xw = px + shift
        const d = (px - boostX) / 160
        const gain = (1 + boost * 0.55 * Math.exp(-d * d)) * (1 + charge * 0.4)
        // Two slow carriers: wide, readable curves instead of a fine buzz.
        const osc = Math.sin(xw * 0.16 + phase) * 0.62 + Math.sin(xw * 0.071 - phase * 0.6 + 1.3) * 0.38
        const envelopeValue = speaking ? Math.min(1, 0.12 + live * 1.25) * (0.55 + 0.45 * envelopeAt(envelope, xw * 0.5)) : envelopeAt(envelope, xw)
        points.push([px, mid + osc * Math.min(1, envelopeValue * gain) * amp])
        if (px === maxX) break
      }

      // Quadratic curves through the midpoints: a smooth line with no corners.
      const path = new Path2D()
      let lastY = mid
      if (points.length) {
        path.moveTo(points[0][0], points[0][1])
        for (let i = 1; i < points.length - 1; i++) {
          const [x0, y0] = points[i]
          const [x1, y1] = points[i + 1]
          path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
        }
        const last = points[points.length - 1]
        path.lineTo(last[0], last[1])
        lastY = last[1]
      }

      const stroke = (color: string, glow: string) => {
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.lineWidth = 6
        ctx.strokeStyle = glow
        ctx.stroke(path)
        ctx.lineWidth = 1.6
        ctx.strokeStyle = color
        ctx.stroke(path)
      }

      if (src && !speaking) {
        stroke('rgba(111, 227, 232, 0.45)', 'rgba(111, 227, 232, 0.06)')
        const p = progressRef.current
        if (p > 0) {
          ctx.save()
          ctx.beginPath()
          ctx.rect(0, 0, width * p, height)
          ctx.clip()
          stroke('#ff3d54', 'rgba(255, 61, 84, 0.2)')
          ctx.restore()
        }
      } else if (speaking) {
        stroke('#6fe3e8', 'rgba(111, 227, 232, 0.22)')
      } else {
        stroke('#ff3d54', 'rgba(255, 61, 84, 0.2)')
      }

      // The beam head while the trace is still being written.
      if (reveal < 1) {
        const g = ctx.createRadialGradient(maxX, lastY, 0, maxX, lastY, 14)
        g.addColorStop(0, 'rgba(255, 200, 205, 0.9)')
        g.addColorStop(1, 'rgba(255, 61, 84, 0)')
        ctx.fillStyle = g
        ctx.fillRect(maxX - 14, lastY - 14, 28, 28)
      }
    }

    // Keep drawing while anything moves: the drift, a charge, or a live voice.
    const busy = () =>
      holdStartRef.current !== null || charge > 0.01 || (level?.current ?? null) !== null || live > 0.01
    const loop = (now: number) => {
      draw(now)
      const visible = onScreen && document.visibilityState === 'visible'
      if (visible && (motion || busy())) raf = requestAnimationFrame(loop)
      else raf = 0
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop)
    }
    wakeRef.current = wake

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(performance.now())
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      if (onScreen) wake()
    })
    io.observe(canvas)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') wake()
    }
    document.addEventListener('visibilitychange', onVisibility)

    resize()
    wake()

    return () => {
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [motion, src, holdMs, level])

  // A voice starting elsewhere wakes the loop even with animations off.
  useEffect(() => {
    if (!level) return
    const id = window.setInterval(() => {
      if (level.current !== null) wakeRef.current()
    }, 200)
    return () => window.clearInterval(id)
  }, [level])

  useEffect(() => {
    if (holdDisabled) holdStartRef.current = null
  }, [holdDisabled])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onTime = () => {
      progressRef.current = audio.duration ? audio.currentTime / audio.duration : 0
    }
    const onEnd = () => {
      setPlaying(false)
      progressRef.current = 0
    }
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended', onEnd)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended', onEnd)
    }
  }, [src])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    bleeps.click?.play()
    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      void audio.play().then(() => setPlaying(true))
    }
  }

  return (
    <div
      className="scope"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse' || !canHoldRef.current || heldRef.current) return
        holdStartRef.current = performance.now()
        wakeRef.current()
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') pointerRef.current = e.clientX - e.currentTarget.getBoundingClientRect().left
      }}
      onPointerLeave={() => {
        pointerRef.current = null
        holdStartRef.current = null
        heldRef.current = false
      }}
    >
      <canvas ref={canvasRef} className="scope__canvas" aria-hidden="true" />
      {onHold && (
        <div ref={chargeRef} className="scope__charge" aria-hidden="true">
          {t.voice.charging}
        </div>
      )}
      <div className="scope__actions">
        {src && (
          <>
            <audio ref={audioRef} src={src} preload="none" />
            <button type="button" className="scope__play" onClick={toggle}>
              {playing ? t.home.stop : t.home.listen}
            </button>
          </>
        )}
        {onHold && (
          // Touch screens and keyboards can't "rest" on the wave; this opens the channel directly.
          <button type="button" className="scope__voice" onClick={() => onHold()} disabled={holdDisabled}>
            {t.voice.open}
          </button>
        )}
      </div>
    </div>
  )
}
