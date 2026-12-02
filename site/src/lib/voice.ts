import type { MutableRefObject } from 'react'

// Playing a voice line and reporting how loud it is right now, so the hero
// wave can move with the voice.
//
// Recordings go through Web Audio (fetch + decode + analyser). If that fails
// (for example a host that doesn't allow cross-origin reads), the file plays
// through a plain <audio> element and the loudness is imitated.
// Lines without a recording are read by the browser's speech synthesis with a
// low, flat "station" voice. E.V.A uses the same synthesis with her own
// settings from the admin panel.

export interface Playback {
  stop: () => void
  /** Resolves when playback ends or is stopped. */
  done: Promise<void>
}

type Level = MutableRefObject<number | null>

let context: AudioContext | null = null

function audioContext(): AudioContext {
  if (!context) context = new AudioContext()
  return context
}

/** True once the visitor has clicked or typed on the page; browsers only allow sound after that. */
export function pageActivated(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
  return ua ? ua.hasBeenActive : true
}

/** Plays a recording. Rejects if the browser refuses to play. */
export async function playRecording(url: string, level: Level, onProgress?: (p: number) => void): Promise<Playback> {
  try {
    const ac = audioContext()
    if (ac.state === 'suspended') await ac.resume()
    const res = await fetch(url)
    if (!res.ok) throw new Error(`audio ${res.status}`)
    const buffer = await ac.decodeAudioData(await res.arrayBuffer())

    const source = ac.createBufferSource()
    source.buffer = buffer
    const analyser = ac.createAnalyser()
    analyser.fftSize = 1024
    source.connect(analyser)
    analyser.connect(ac.destination)

    const samples = new Float32Array(analyser.fftSize)
    const startedAt = ac.currentTime
    let raf = 0
    let finished = false
    const tick = () => {
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
      const rms = Math.sqrt(sum / samples.length)
      level.current = Math.min(1, rms * 4.5)
      onProgress?.(Math.min(1, (ac.currentTime - startedAt) / buffer.duration))
      raf = requestAnimationFrame(tick)
    }

    const done = new Promise<void>((resolve) => {
      source.onended = () => {
        finished = true
        cancelAnimationFrame(raf)
        level.current = null
        onProgress?.(1)
        resolve()
      }
    })
    source.start()
    tick()
    return {
      done,
      stop: () => {
        if (finished) return
        try {
          source.stop()
        } catch {
          // already stopped
        }
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'NotAllowedError') throw err
    return playElement(url, level, onProgress)
  }
}

async function playElement(url: string, level: Level, onProgress?: (p: number) => void): Promise<Playback> {
  const audio = new Audio(url)
  await audio.play()
  let raf = 0
  const tick = () => {
    // No analyser here: a gentle imitation of speech.
    const t = audio.currentTime
    level.current = audio.paused ? 0 : 0.35 + 0.3 * Math.abs(Math.sin(t * 7.3)) * Math.abs(Math.sin(t * 2.1 + 1))
    if (audio.duration) onProgress?.(t / audio.duration)
    raf = requestAnimationFrame(tick)
  }
  tick()
  const done = new Promise<void>((resolve) => {
    const end = () => {
      cancelAnimationFrame(raf)
      level.current = null
      onProgress?.(1)
      resolve()
    }
    audio.addEventListener('ended', end)
    audio.addEventListener('pause', end)
    audio.addEventListener('error', end)
  })
  return { done, stop: () => audio.pause() }
}

/** How a synthesized voice sounds. */
export interface SpeechSettings {
  pitch: number
  rate: number
  /** A voice name as the browser lists it. Missing or not installed → the first voice for the language. */
  voiceName?: string
}

const STATION: SpeechSettings = { pitch: 0.1, rate: 0.9 }

/** The browser's voices for a language ("en", "tr"). The list can arrive late, so this waits briefly for it. */
export function listVoices(lang: string): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([])
  const synth = window.speechSynthesis
  const filter = (all: SpeechSynthesisVoice[]) => all.filter((v) => v.lang.toLowerCase().startsWith(lang))
  const now = synth.getVoices()
  if (now.length) return Promise.resolve(filter(now))
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done)
      resolve(filter(synth.getVoices()))
    }
    synth.addEventListener('voiceschanged', done)
    window.setTimeout(done, 1500)
  })
}

/** Reads text aloud with the given voice settings. Returns null when the browser can't speak. */
export function speak(text: string, lang: string, level: Level | null, settings: SpeechSettings): Playback | null {
  if (!('speechSynthesis' in window)) return null
  const synth = window.speechSynthesis
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang === 'tr' ? 'tr-TR' : 'en-US'
  utterance.pitch = settings.pitch
  utterance.rate = settings.rate
  const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang))
  const voice = voices.find((v) => v.name === settings.voiceName) ?? voices[0]
  if (voice) utterance.voice = voice

  let pulse = 0.8
  let raf = 0
  let speaking = true
  utterance.onboundary = () => {
    pulse = 1
  }
  const tick = () => {
    pulse *= 0.93
    if (level) level.current = speaking ? 0.22 + pulse * 0.55 : null
    if (speaking) raf = requestAnimationFrame(tick)
  }

  const done = new Promise<void>((resolve) => {
    const end = () => {
      speaking = false
      cancelAnimationFrame(raf)
      if (level) level.current = null
      resolve()
    }
    utterance.onend = end
    utterance.onerror = end
  })

  synth.cancel()
  synth.speak(utterance)
  tick()
  return { done, stop: () => synth.cancel() }
}

/** Reads text aloud in a low, robotic station voice. Returns null when the browser can't speak. */
export function speakAsStation(text: string, lang: string, level: Level): Playback | null {
  return speak(text, lang, level, STATION)
}
