// Content that the crew edits from the admin panel. Stored as JSON in
// public/content/ and loaded when the site starts.

/** Text in every language the site speaks. English is required; others fall back to it. */
export interface Text {
  en: string
  tr?: string
}

export interface SiteContent {
  /** The dubbing team's name, shown above the crew cards. */
  crewName?: string
  contactEmail: string
  /** Path to an audio file in public/, e.g. "sounds/intro.mp3". Turns the hero scope into a player. */
  introAudio: string | null
  /** Seconds the pointer has to rest on the hero wave before a voice line opens. Default 3. */
  holdSeconds?: number
}

export type WorkCategory = 'dubbing' | 'games' | 'localization' | 'audio' | 'writing'
export const WORK_CATEGORIES: WorkCategory[] = ['dubbing', 'games', 'localization', 'audio', 'writing']

/** Something the crew made or worked on, shown in the "Our work" window. */
export interface Work {
  id: string
  title: Text
  category: WorkCategory
  /** What the crew did, e.g. "Turkish dub, four voices". */
  credit: Text
  description?: Text
  /** Cover image: an uploaded file or an address. */
  image?: string
  /** Where to see or hear it: YouTube, Steam, itch.io… */
  link?: string
  year?: number
  /** Shown first in its row, with a star. */
  featured?: boolean
}

/** A line a crew member recorded; plays when someone rests on the hero wave. */
export interface VoiceLine {
  id: string
  /** Who speaks, e.g. a crew member's name. */
  speaker: string
  /** The character or style, e.g. "Villain". */
  role?: Text
  line: Text
  /** Recording: an uploaded file or an address. Without one, the station voice reads the line. */
  audio?: string
}

export interface CrewMember {
  id: string
  name: string
  role: Text
  voice?: Text
  fields: Text
  /** Path to a demo recording in public/, e.g. "sounds/demo-ilke.mp3". */
  demo?: string
  /** Card background: a ready-made key (config/banners.ts), an uploaded file or an address. */
  background?: string
}

export interface Service {
  id: string
  name: Text
  description: Text
}

export type Platform = 'pc' | 'playstation' | 'xbox' | 'switch' | 'mobile'
export type Mood = 'action' | 'story' | 'explore' | 'chill' | 'brain' | 'horror' | 'social'
export type Session = 'short' | 'medium' | 'long'
export type Players = 'solo' | 'group' | 'both'
export type Difficulty = 1 | 2 | 3

export const PLATFORMS: Platform[] = ['pc', 'playstation', 'xbox', 'switch', 'mobile']
export const MOODS: Mood[] = ['action', 'story', 'explore', 'chill', 'brain', 'horror', 'social']
export const SESSIONS: Session[] = ['short', 'medium', 'long']
export const PLAYERS: Players[] = ['solo', 'group', 'both']

export interface Game {
  id: string
  name: string
  year?: number
  genres: string[]
  platforms: Platform[]
  moods: Mood[]
  difficulty: Difficulty
  session: Session
  players: Players
  /** One-line pitch written by the crew. */
  why: Text
  /** Turkish support. Once any game has it, the wizard asks about it. */
  turkish?: 'dub' | 'subtitles' | 'none'
  /** Cover image URL. Without one, the Steam cover is used when steamAppId is set. */
  image?: string
  steamAppId?: number
  rawgSlug?: string
  metacritic?: number
}

export type TriviaCategory = 'games' | 'voice' | 'studio'
export const TRIVIA_CATEGORIES: TriviaCategory[] = ['games', 'voice', 'studio']

export interface TriviaQuestion {
  id: string
  category: TriviaCategory
  question: Text
  /** Exactly four options. The first one is the correct answer; the order is shuffled in play. */
  options: [Text, Text, Text, Text]
  explanation: Text
}

/** How E.V.A's voice sounds. Read by the browser's speech synthesis, so voices differ per device. */
export interface EvaVoice {
  /** E.V.A reads her answers aloud (visitors can still mute her). */
  enabled: boolean
  /** 0–2; 1 is the voice's natural pitch. */
  pitch: number
  /** 0.5–2; 1 is normal speed. */
  rate: number
  /** Preferred voice per language, by name as the browser lists it. Missing → the first voice for that language. */
  voices?: { en?: string; tr?: string }
}

/** The assistant in the bottom-right corner. */
export interface EvaContent {
  name: string
  /** First message when the chat opens. */
  greeting: Text
  /** Said when nothing in the knowledge base matches. */
  fallback: Text
  voice: EvaVoice
  /** The optional open-source language model that runs in the visitor's browser. */
  model: {
    enabled: boolean
    /** A Hugging Face model with ONNX weights, e.g. "onnx-community/Qwen2.5-0.5B-Instruct". */
    id: string
  }
  /** Smart search: matching by meaning as well as by words, with a small embedding model in the visitor's browser. Missing in older saved content. */
  semantic?: EvaSemantic
  /** Answers written by a large language model on a server (Groq), grounded in the site's content. Missing in older saved content: treated as on. */
  remote?: EvaRemote
}

export interface EvaRemote {
  enabled: boolean
}

export interface EvaSemantic {
  enabled: boolean
  /** A Hugging Face feature-extraction model with ONNX weights, e.g. "Xenova/multilingual-e5-small". */
  id: string
}

/** A question E.V.A can answer, written by the crew. */
export interface FaqEntry {
  id: string
  question: Text
  /** Other ways people ask it, comma separated. Helps matching. */
  keywords?: Text
  answer: Text
  /** In-app route (e.g. "/wizard") or address shown as a button under the answer. */
  link?: string
}

export interface Content {
  site: SiteContent
  crew: CrewMember[]
  services: Service[]
  games: Game[]
  trivia: TriviaQuestion[]
  works: Work[]
  voices: VoiceLine[]
  eva: EvaContent
  faq: FaqEntry[]
}

export type ContentKey = keyof Content
export const CONTENT_KEYS: ContentKey[] = [
  'site',
  'crew',
  'services',
  'games',
  'trivia',
  'works',
  'voices',
  'eva',
  'faq'
]

/** Text in the given language, falling back to English. */
export function pick(text: Text | undefined, locale: string): string {
  if (!text) return ''
  const value = (text as unknown as Record<string, string | undefined>)[locale]
  return value && value.trim() ? value : text.en
}
