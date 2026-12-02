import { type MutableRefObject, useCallback, useEffect, useRef, useState } from 'react'
import { Animator, Text, cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { useContent } from '../content/store'
import { type VoiceLine, pick } from '../content/types'
import { useI18n, useT } from '../i18n'
import { usePreferences } from '../lib/preferences'
import { type Playback, pageActivated, playRecording, speakAsStation } from '../lib/voice'
import { Button } from '../ui/Button'
import { Frame } from '../ui/Frame'

interface VoiceWindowProps {
  open: boolean
  onClose: () => void
  /** Written while a voice plays (0–1); the hero wave reads it. */
  level: MutableRefObject<number | null>
}

type Phase = 'ready' | 'playing' | 'blocked' | 'ended'

/**
 * "Incoming transmission": opens over the hero wave like an old monitor
 * switching on, and plays a line a crew member recorded. Without recorded
 * lines, the station voice greets the visitor.
 */
export function VoiceWindow({ open, onClose, level }: VoiceWindowProps) {
  const t = useT()
  const { locale } = useI18n()
  const { sound } = usePreferences()
  const bleeps = useBleeps<SoundName>()
  const lines = useContent()?.voices ?? []
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  const [line, setLine] = useState<VoiceLine | null>(null)
  const [phase, setPhase] = useState<Phase>('ready')
  const [progress, setProgress] = useState(0)
  const playback = useRef<Playback | null>(null)
  const lastId = useRef<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const stop = useCallback(() => {
    playback.current?.stop()
    playback.current = null
    level.current = null
  }, [level])

  const start = useCallback(
    async (chosen: VoiceLine | null) => {
      stop()
      setProgress(0)
      const text = chosen ? pick(chosen.line, locale) : t.voice.greeting
      try {
        let pb: Playback | null
        if (chosen?.audio) {
          pb = await playRecording(chosen.audio, level, setProgress)
        } else {
          // A line without a recording (or no lines at all) is read by the station voice.
          const lang = chosen && !chosen.line[locale as 'tr'] ? 'en' : locale
          pb = speakAsStation(text, lang, level)
        }
        if (!pb) {
          setPhase('ended')
          return
        }
        playback.current = pb
        setPhase('playing')
        await pb.done
        if (playback.current === pb) {
          playback.current = null
          setPhase('ended')
        }
      } catch {
        // The browser refused to play without a click.
        setPhase('blocked')
      }
    },
    [level, locale, stop, t]
  )

  const choose = useCallback((): VoiceLine | null => {
    if (lines.length === 0) return null
    const pool = lines.length > 1 ? lines.filter((l) => l.id !== lastId.current) : lines
    const next = pool[Math.floor(Math.random() * pool.length)]
    lastId.current = next.id
    return next
  }, [lines])

  // Opening: pick a line and play it when the browser allows it.
  useEffect(() => {
    if (!open) return
    setMounted(true)
    setClosing(false)
    const chosen = choose()
    setLine(chosen)
    bleeps.open?.play()
    window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60)
    if (sound && pageActivated()) void start(chosen)
    else setPhase('blocked')
    // Runs when the window opens.
  }, [open])

  // Closing: stop the voice and play the closing animation before unmounting.
  useEffect(() => {
    if (open || !mounted) return
    stop()
    setClosing(true)
    const id = window.setTimeout(() => {
      setMounted(false)
      setClosing(false)
    }, 260)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => stop, [stop])

  if (!mounted) return null

  const speaker = line ? line.speaker : t.voice.station
  const role = line?.role ? pick(line.role, locale) : line ? '' : t.voice.stationRole
  const text = line ? pick(line.line, locale) : t.voice.greeting

  return (
    <div
      className={cx('voice-window', closing && 'is-closing', phase === 'playing' && 'is-playing')}
      role="dialog"
      aria-modal="false"
      aria-labelledby="voice-window-title"
    >
      <Animator root active={open && !closing} combine manager="stagger" duration={{ enter: 0.3, exit: 0.18, stagger: 0.05 }}>
        <Animator>
          <Frame kind="kranox" className="voice-window__frame" />
        </Animator>
        <div className="voice-window__inner">
          <header className="voice-window__head">
            <p className="voice-window__label">
              <span className="voice-window__dot" aria-hidden="true" />
              {t.voice.incoming}
            </p>
            <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} title={t.voice.close}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <span className="sr-only">{t.voice.close}</span>
            </button>
          </header>

          <h2 id="voice-window-title" className="voice-window__speaker">
            {speaker}
            {role && <span className="voice-window__role">{role}</span>}
          </h2>

          <Animator key={`${line?.id ?? 'station'}-${locale}`} duration={{ enter: Math.min(2.4, 0.5 + text.length * 0.02) }}>
            <Text as="p" manager="decipher" className="voice-window__line">
              {`“${text}”`}
            </Text>
          </Animator>

          <div className="voice-window__meter" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress})` }} />
          </div>

          <div className="voice-window__actions">
            {phase === 'blocked' && (
              <Button tone="signal" size="small" onClick={() => void start(line)}>
                {t.voice.play}
              </Button>
            )}
            {phase === 'ended' && (
              <Button size="small" onClick={() => void start(line)}>
                {t.voice.replay}
              </Button>
            )}
            {lines.length > 1 && (
              <Button
                size="small"
                onClick={() => {
                  const next = choose()
                  setLine(next)
                  void start(next)
                }}
              >
                {t.voice.another}
              </Button>
            )}
            {phase === 'playing' && <span className="voice-window__status">{t.voice.onAir}</span>}
          </div>
        </div>
      </Animator>
    </div>
  )
}
