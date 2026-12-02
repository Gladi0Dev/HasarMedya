import type { Category, Post, Profile, Thread } from './types'

// Demo data. Written to the browser on first visit; "Reset demo data" puts
// everything back to this state.

export const CATEGORIES: Category[] = [
  {
    slug: 'dubbing',
    name: { en: 'Dubbing & voice acting', tr: 'Dublaj ve seslendirme' },
    description: { en: 'Character work, demo reels, voices and casting calls.', tr: 'Rol çalışması, demo kayıtlar, karakter sesleri ve kast duyuruları.' },
    order: 1
  },
  {
    slug: 'studio',
    name: { en: 'Home studio & audio', tr: 'Ev stüdyosu ve ses tekniği' },
    description: { en: 'Microphones, interfaces, acoustics and the recording chain.', tr: 'Mikrofon, ses kartı, akustik ve kayıt zinciri.' },
    order: 2
  },
  {
    slug: 'writing',
    name: { en: 'Writing & scripts', tr: 'Yazarlık ve senaryo' },
    description: { en: 'Novels, game scripts, dialogue and feedback.', tr: 'Roman, oyun senaryosu, diyalog yazımı ve geri bildirim.' },
    order: 3
  },
  {
    slug: 'localization',
    name: { en: 'Translation & localization', tr: 'Çeviri ve lokalizasyon' },
    description: { en: 'Game and visual novel translation, terminology, tone and adaptation.', tr: 'Oyun ve görsel roman çevirisi, terminoloji, ton ve yerelleştirme.' },
    order: 4
  },
  {
    slug: 'games',
    name: { en: 'Games talk', tr: 'Oyun konuşmaları' },
    description: { en: "What are you playing, what do you recommend, what let you down?", tr: 'Ne oynuyorsun, ne öneriyorsun, neyi beğenmedin?' },
    order: 5
  },
  {
    slug: 'showcase',
    name: { en: 'Showcase', tr: 'Vitrin' },
    description: { en: 'Share your recording, writing or project and get notes from people who know the craft.', tr: 'Kaydını, yazını ya da projeni paylaş; işini bilenlerden geri bildirim al.' },
    order: 6
  }
]

export const SEED_PROFILES: Profile[] = [
  { id: 'p-hasar', username: 'Hasar', role: 'admin', specialties: ['Dubbing direction'] },
  { id: 'p-baritone', username: 'BaritoneBey', role: 'member', specialties: ['Voice acting'] },
  { id: 'p-booth', username: 'BoothRat', role: 'member', specialties: ['Home studio', 'Acoustics'] },
  { id: 'p-ece', username: 'SubberEce', role: 'instructor', specialties: ['Translation', 'Localization'] },
  { id: 'p-quill', username: 'NightQuill', role: 'member', specialties: ['Writing', 'Scripts'] },
  { id: 'p-pixel', username: 'PixelPasha', role: 'member', specialties: ['Game development'] }
]

interface SeedThread {
  id: string
  category: string
  title: string
  pinned?: boolean
  posts: Array<{ author: string; hoursAgo: number; body: string }>
}

const THREADS: SeedThread[] = [
  {
    id: 't-rules',
    category: 'dubbing',
    title: 'Forum rules and first steps',
    pinned: true,
    posts: [
      {
        author: 'p-hasar',
        hoursAgo: 240,
        body:
          'Welcome aboard. This is the workbench for people who work with voice, audio, writing, translation and games.\n\nFour rules:\n1. Critique the work, not the person.\n2. Don’t share someone else’s recording, script or translation without permission.\n3. No personal details: no phone numbers, addresses or ID numbers, yours or anyone else’s.\n4. No ads or spam. A jobs board is coming as its own category.\n\nThis is a demo: what you write stays in your browser.'
      }
    ]
  },
  {
    id: 't-villain',
    category: 'dubbing',
    title: 'How do you go deep for a villain without wrecking your voice?',
    posts: [
      {
        author: 'p-baritone',
        hoursAgo: 26,
        body:
          'On long sessions I try to hold that gravelly villain tone and after two hours my voice is gone. How do you get depth without squeezing the throat? Anything besides warm water and breaks?'
      },
      {
        author: 'p-booth',
        hoursAgo: 9,
        body:
          'Put the grit in the breath, not the throat. Get a little closer to a directional mic and the proximity effect adds the low end for you, so you don’t have to force it.'
      },
      {
        author: 'p-hasar',
        hoursAgo: 3,
        body:
          'Also, don’t open the session with the heaviest lines. Save them for the end. A scream on a warmed-up voice doesn’t follow you into the next day.'
      }
    ]
  },
  {
    id: 't-booth',
    category: 'studio',
    title: 'Blankets or acoustic panels? Vocal booth ideas for a rental',
    posts: [
      {
        author: 'p-booth',
        hoursAgo: 50,
        body:
          "I'm renting and can't drill into the walls. Should I hang blankets inside the wardrobe or buy freestanding panels? Budget is tight."
      },
      {
        author: 'p-baritone',
        hoursAgo: 20,
        body:
          'I hung a thick duvet between two mic stands and one more behind me. Room reflections dropped a lot. Try that before spending money on panels.'
      }
    ]
  },
  {
    id: 't-formal-you',
    category: 'localization',
    title: "Visual novels into Turkish: informal 'sen' or formal 'siz'?",
    posts: [
      {
        author: 'p-ece',
        hoursAgo: 8,
        body:
          'Carrying Japanese forms of address into Turkish, the sen/siz choice ends up defining the relationship between characters. I switch the form of address when the relationship changes and log it in the glossary. How do you handle it?'
      },
      {
        author: 'p-quill',
        hoursAgo: 2,
        body:
          'Using the switch as a story beat is great. Readers feel that shift. It lands as hard as a scene.'
      }
    ]
  },
  {
    id: 't-dialogue',
    category: 'writing',
    title: 'Character voice in dialogue: should you know who is talking without tags?',
    posts: [
      {
        author: 'p-quill',
        hoursAgo: 72,
        body:
          'I want readers to know who is speaking without "she said". Beyond word choice, what do you look at? Sentence length, rhythm, a pet phrase?'
      }
    ]
  },
  {
    id: 't-voiced-games',
    category: 'games',
    title: 'Which game recently impressed you with its voice acting?',
    posts: [
      {
        author: 'p-pixel',
        hoursAgo: 5,
        body: "Baldur's Gate 3 for me. Even the narrator is a character in her own right."
      },
      {
        author: 'p-baritone',
        hoursAgo: 1,
        body: 'Hades. Hearing a new line after every death turns voice acting into a game mechanic.'
      }
    ]
  },
  {
    id: 't-reel',
    category: 'showcase',
    title: 'How many characters should my first demo reel have?',
    posts: [
      {
        author: 'p-baritone',
        hoursAgo: 30,
        body:
          "I'm putting together my first demo reel. I'll upload it here once audio uploads are in. For now: how many characters, and how long should it run?"
      },
      {
        author: 'p-hasar',
        hoursAgo: 12,
        body:
          'Keep it short: under a minute and a half, with the three or four characters you do best. Put your strongest take in the first ten seconds; most people casting stop listening after that.'
      }
    ]
  }
]

export function buildSeed(now = Date.now()): { threads: Thread[]; posts: Post[] } {
  const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3_600_000).toISOString()
  const threads: Thread[] = []
  const posts: Post[] = []

  for (const t of THREADS) {
    const last = t.posts[t.posts.length - 1]
    threads.push({
      id: t.id,
      category: t.category,
      title: t.title,
      authorId: t.posts[0].author,
      createdAt: iso(t.posts[0].hoursAgo),
      lastActivityAt: iso(last.hoursAgo),
      replyCount: t.posts.length - 1,
      pinned: t.pinned
    })
    t.posts.forEach((p, i) =>
      posts.push({ id: `${t.id}-${i}`, threadId: t.id, authorId: p.author, body: p.body, createdAt: iso(p.hoursAgo) })
    )
  }
  return { threads, posts }
}
