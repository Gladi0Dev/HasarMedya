// English interface text. To add a language, copy this file (e.g. tr.ts),
// translate the values, type it as `Messages` and register it in index.tsx.
// TypeScript then flags any key the translation is missing.

import type { FindingId } from '../features/academy/audio'
import type { Rank } from '../features/xp/level'
import type { QuestId } from '../features/xp/quests'
import type { XpKind } from '../features/xp/types'

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`

export const en = {
  locale: 'en',

  lang: {
    label: 'Language',
    names: { en: 'English', tr: 'Türkçe' } as Record<string, string>
  },

  content: {
    loading: 'Loading station data…',
    error: "The station data didn't load. Check your connection, then try again.",
    retry: 'Try again'
  },

  cover: { noFeed: 'No feed' },

  // Genre names as they come from RAWG; other languages map them here.
  genres: {} as Record<string, string>,

  nav: {
    label: 'Main menu',
    home: 'Home',
    wizard: 'Game Wizard',
    forum: 'Forum',
    trivia: 'Trivia',
    academy: 'Academy',
    homeAria: 'HasarMedya home',
    skip: 'Skip to content'
  },

  station: {
    // Shown in the side rail as the current "sector" of the station.
    sectors: {
      home: 'Bridge',
      wizard: 'Navigation',
      forum: 'Commons',
      trivia: 'Sim deck',
      academy: 'Training deck',
      admin: 'Control room',
      works: 'Archive',
      profile: 'My profile',
      privacy: 'Privacy',
      lost: 'Uncharted'
    } as Record<string, string>,
    clock: (zone: string) => `Local time (${zone})`,
    depth: 'Depth',
    signal: 'Signal',
    boot: {
      title: 'Hasar Station',
      lines: [
        'Docking request accepted',
        'Pressurizing airlock',
        'Comms array online',
        'Voice channels open'
      ],
      ok: 'OK',
      welcome: 'Welcome aboard.',
      skip: 'Skip'
    }
  },

  controls: {
    soundOn: 'Turn interface sounds off',
    soundOff: 'Turn interface sounds on',
    sounds: 'Interface sounds',
    motionOn: 'Turn animations off',
    motionOff: 'Turn animations on',
    motion: 'Animations',
    volume: 'Volume',
    openCrew: 'Open crew panel',
    signIn: 'Sign in'
  },

  xp: {
    title: 'Experience',
    level: (n: number) => `Lv ${n}`,
    total: (xp: number) => `${xp} XP`,
    progress: (current: number, needed: number) => `${current} / ${needed} XP`,
    badgeLabel: (title: string, level: number, xp: number) => `${title}, level ${level}, ${xp} XP in total`,
    nextRank: (levels: number, title: string) => `${levels} ${levels === 1 ? 'level' : 'levels'} to ${title}`,
    topRank: 'Highest rank reached',
    recent: 'Recent activity',
    noRecent: 'No points yet. Finish a lesson or reply in the forum.',
    gained: (amount: number, kind: string) => `+${amount} XP · ${kind}`,
    levelUp: (level: number) => `Level up! You are now level ${level}.`,
    rankUp: (level: number, title: string) => `Level up! Level ${level}, and a new rank: ${title}.`,
    ranks: {
      E: 'Trainee',
      D: 'Technician',
      C: 'Operator',
      B: 'Specialist',
      A: 'Senior Officer',
      S: 'Station Commander'
    } as Record<Rank, string>,
    kinds: {
      lesson: 'Lesson finished',
      quiz: 'Quiz passed',
      course: 'Course finished',
      thread: 'Thread started',
      reply: 'Reply posted',
      trivia: 'Trivia round',
      daily: 'Daily visit',
      streak: '7-day streak',
      wizard: 'Game wizard',
      check: 'Recording check',
      profile: 'Profile completed'
    } as Record<XpKind, string>
  },

  banners: {
    title: 'Background',
    hint: 'Shown behind your name card and on your course pages.',
    none: 'None',
    saved: 'Background updated.',
    names: {
      studio: 'Studio',
      booth: 'Booth',
      console: 'Console',
      nebula: 'Nebula',
      corridor: 'Corridor',
      waveform: 'Waveform'
    } as Record<string, string>,
    admin: {
      label: 'Card background',
      hint: 'Pick a ready-made one, or upload a picture or paste an address. Leave empty for a plain card.',
      ready: 'Ready-made backgrounds',
      own: 'Your own picture'
    }
  },

  auth: {
    discord: 'Continue with Discord',
    google: 'Continue with Google',
    emailLabel: 'E-mail address',
    emailPlaceholder: 'you@example.com',
    sendLink: 'Send sign-in link',
    sending: 'Sending…',
    opening: (name: string) => `Opening ${name}…`,
    sentTitle: 'Check your inbox',
    sentBody: (email: string) =>
      `We sent a sign-in link to ${email}. Open it in this browser; it works once and expires soon. If it does not arrive, look in spam.`,
    resend: 'Send again',
    resendIn: (seconds: number) => `Send again in ${seconds} s`,
    otherEmail: 'Use another address',
    note: 'No password. We keep a name and an avatar from your account (from Discord also its user ID). Your e-mail stays with our sign-in service and is never shown on the site.',
    privacy: 'Privacy',
    errors: {
      'invalid-email': 'That does not look like an e-mail address.',
      'provider-disabled': 'This way of signing in is not switched on yet. Try another one.',
      'rate-limited': 'Too many attempts. Wait a few minutes and try again.',
      network: 'The sign-in service did not answer. Check your connection and try again.',
      failed: 'Sign-in did not start. Try again.'
    } as Record<'invalid-email' | 'provider-disabled' | 'rate-limited' | 'network' | 'failed', string>
  },

  crew: {
    title: 'Crew panel',
    close: 'Close crew panel',
    identity: 'Identity',
    rename: {
      open: 'Change username',
      label: 'New username',
      hint: '3-24 characters: letters, digits, underscore, dot, hyphen. No spaces or accented letters.',
      save: 'Save',
      done: (name: string) => `Your username is now @${name}.`
    },
    via: { discord: 'Discord', callsign: 'Callsign', google: 'Google', email: 'E-mail' } as Record<
      'discord' | 'callsign' | 'google' | 'email',
      string
    >,
    signOut: 'Sign out',
    signedOutTitle: 'You are not signed in',
    signedOutBody: {
      discord: 'Sign in with Discord, Google or an e-mail link to post in the forum. No password to remember.',
      callsign: 'Sign in to post in the forum. In this demo, your profile stays in this browser.'
    } as Record<'discord' | 'callsign', string>,
    checking: 'Checking your sign-in…',
    discordSignIn: 'Sign in with Discord',
    redirecting: 'Opening Discord…',
    discordNote: 'We only receive your Discord name, avatar and user ID. Discord shares your e-mail with our sign-in service; it is never shown.',
    discordSetup: 'Demo mode: Discord sign-in opens once Supabase is connected (README → Forum and Discord).',
    signInErrors: {
      denied: 'Sign-in was cancelled.',
      failed: "Sign-in didn't complete. Try again.",
      expired: 'That sign-in link expired or was already used. Ask for a new one.'
    } as Record<'denied' | 'failed' | 'expired', string>,
    callsignLabel: 'Pick a callsign',
    callsignPlaceholder: 'e.g. NightShiftVoice',
    callsignSubmit: 'Board',
    record: 'Your record',
    triviaBest: 'Trivia best',
    threads: 'Threads started',
    replies: 'Replies',
    settings: 'Settings',
    account: 'Account',
    dataNote: {
      discord:
        'Your profile holds a public name and avatar; if you came from Discord, also your Discord ID (not shown to others). Your e-mail stays with our sign-in service and is not on your profile. Deleting the account removes all of it; your posts stay, signed "former member".',
      callsign: 'Your demo profile lives in this browser only. Deleting it keeps your posts, signed "former member".'
    } as Record<'discord' | 'callsign', string>,
    deleteAccount: 'Delete my account',
    deleteConfirm: 'Delete your account? This cannot be undone.',
    deleteYes: 'Yes, delete it',
    deleted: 'Your account was deleted.',
    signedIn: (name: string) => `Signed in as ${name}.`,
    signedOut: 'Signed out.'
  },

  works: {
    open: 'Our work',
    seeAll: 'See our work',
    archive: 'Archive',
    title: 'Our work',
    lead: 'Dubbing, indie games, localization and audio the crew has worked on.',
    filter: 'Show',
    all: 'All',
    categories: {
      dubbing: 'Dubbing',
      games: 'Indie games',
      localization: 'Localization',
      audio: 'Audio & podcasts',
      writing: 'Writing'
    } as Record<string, string>,
    prev: 'Previous',
    next: 'Next',
    view: 'Open',
    featured: 'Featured',
    empty: 'Nothing here yet.',
    close: 'Close'
  },

  voice: {
    charging: 'Opening a channel…',
    open: 'Hear a crew voice',
    incoming: 'Incoming transmission',
    close: 'Close the channel',
    station: 'Hasar Station',
    stationRole: 'Station voice',
    greeting: 'Hasar Station here. Channel open. Welcome aboard, traveller.',
    play: 'Play',
    replay: 'Play again',
    another: 'Another voice',
    onAir: 'On air'
  },

  eva: {
    dataLoading: 'One moment, the station data is still loading. I will answer as soon as it arrives.',
    dataError: "I couldn't load the station data, so I can't answer yet. Check your connection and try again.",
    answerError: 'Something went wrong while I was looking that up. You can write to the crew instead.',
    ask: (name: string) => `Talk to ${name}`,
    close: 'Close the chat',
    subtitle: 'Station assistant',
    placeholder: 'Type a question…',
    send: 'Send',
    log: 'Conversation',
    thinking: 'Thinking…',
    you: 'You',
    voiceOn: 'Mute the voice',
    voiceOff: 'Read answers aloud',
    clear: 'New conversation',
    stop: 'Stop',
    // Feedback and the notice about the anonymous question log
    rate: 'Was this answer helpful?',
    rateUp: 'Yes, this answer helped',
    rateDown: 'No, this answer did not help',
    rated: 'Thanks for your feedback.',
    privacyNote: 'Questions are saved anonymously (personal data removed) for up to 90 days to improve the answers.',
    // Modes
    modeQuick: 'Quick answers',
    modeModel: 'AI model',
    modeHint: {
      quick: 'Instant answers from the site’s own information. Works offline.',
      model: 'An open-source language model running in your browser. It writes the answer on your device. Offered because the AI server is not available.'
    },
    // AI answers from the server (Groq)
    aiOn: 'AI answers are on: E.V.A writes with an AI, using what the site knows.',
    aiOff: 'Quick answers only. Nothing leaves your browser.',
    aiSwitchOff: 'Turn off',
    aiSwitchOn: 'Turn on AI',
    aiFallback: 'The AI couldn’t answer just now, so this is a quick answer.',
    aiPrivacy:
      'With AI on, your questions and the matching site information are sent to Groq (a US company) to write the answer. E-mail addresses, phone numbers and other personal data are removed first.',
    modelLoad: (size: string) => `Download the model (${size})`,
    modelLoadNote: 'Downloads once, then loads from your browser’s cache.',
    modelLoading: (pct: string) => `Loading the model… ${pct}`,
    modelReady: (device: string) => `Model ready (${device === 'webgpu' ? 'graphics card' : 'processor, slower'}).`,
    modelFailed: 'The model didn’t load. Quick answers still work.',
    modelSlow: 'No WebGPU here, so the model runs on the processor and answers slowly.',
    semanticLoading: (pct: string) => `Smart search loading… ${pct}`,
    semanticReady: 'Smart search ready.',
    semanticFailed: 'Smart search didn’t load. Word search still works.',
    sourceLabel: {
      intent: 'Quick answer',
      faq: 'From the FAQ',
      knowledge: 'From the site',
      fallback: 'Not sure',
      model: 'AI model · experimental',
      ai: 'E.V.A · AI'
    } as Record<string, string>,
    // Answers
    hello: 'Hello! What can I help you with?',
    welcome: 'You’re welcome. Anything else?',
    fine: 'Doing well, thanks for asking. What can I help you with?',
    capabilities: (name: string) =>
      `I'm ${name}. I can tell you what the crew does, how to order a dub or a translation, what it costs and how long it takes, how the forum and sign-in work, and I can suggest games. Try one of these:`,
    gamesIntro: 'A few of the games the crew picked:',
    botAnswer: (name: string) =>
      `I'm ${name}, a bot, not a person. I answer from what the site knows, and when I can't, a real person on the crew will.`,
    okay: 'Great. Ask me anything else about the crew, the site or the games.',
    fallbackTry: 'You could ask me something like this:',
    bye: 'See you around the station.',
    identity: (name: string) =>
      `I'm ${name}, the station's assistant. I answer questions about the crew's services, the site, the forum and the games. When I can't help, I'll point you to a person.`,
    contact: (email: string) => `You can write to the crew at ${email}. A person reads every message.`,
    contactNoEmail: 'The crew hasn’t set a contact address yet. You can reach them on the forum.',
    servicesIntro: 'Here is what the crew does:',
    crewIntro: (name: string) => `The ${name} crew:`,
    crewLine: (name: string, role: string, fields: string) => `${name}, ${role}. ${fields}.`,
    worksIntro: 'The crew’s past work is in the “Our work” window, grouped by type.',
    triviaIntro: 'Trivia is a quick round on games, voice acting and the studio.',
    forumIntro: 'The forum is where voice actors, writers and players talk. Sign in with Discord to post.',
    maybe: 'I think this is what you mean:',
    fallback: 'I don’t have an answer for that yet. You can write to the crew and a person will get back to you.',
    writeEmail: 'Write to the crew',
    handoffSubject: 'Question from the website',
    handoffBody: 'Hello, I talked to E.V.A on the website and have a question:',
    open: 'Open',
    seeWorks: 'See our work',
    openWizard: 'Open the game wizard',
    openTrivia: 'Play trivia',
    openForum: 'Go to the forum',
    language: 'English'
  },

  // E.V.A knowing the signed-in member (all of it is computed in the browser).
  evaMember: {
    signIn:
      'I can only do that once you are signed in. Sign in from the crew panel (top right). Your progress, lesson suggestions and last recording check are read only in this browser.',
    greeting: (name: string, level: number, rank: string) => `Hello ${name}, Lv ${level} · ${rank}.`,
    nextLesson: (title: string) => `Your next lesson: ${title}.`,
    chips: {
      recording: 'How was my recording?',
      learn: 'Suggest me a lesson',
      games: 'Suggest me a game',
      lists: 'What is on my list?'
    },
    profile: {
      label: 'E.V.A can use my profile',
      hintOff: 'Off: only the quick answers in your browser use your level and progress. Nothing about you goes to the AI.',
      hintOn: 'On: AI answers also get your level, course progress and a summary of your last recording check (numbers only, never the audio).'
    },
    offer: {
      text: 'Want me to use your level, progress and last check summary in AI answers too? You can change this any time.',
      yes: 'Yes, use it',
      no: 'Not now',
      accepted: 'Done. AI answers can now use your profile summary.',
      declined: 'Okay. Your profile stays in your browser.'
    },
    openLesson: (title: string) => `Open: ${title}`,
    openCourse: (title: string) => `Course: ${title}`,
    recording: {
      intro: 'I can’t hear the audio, but I can look at the technical measurements from your last recording check.',
      none: 'You haven’t run a recording check yet. Pick a file there and I can go through the numbers.',
      private: 'The file never leaves your browser.',
      measures: (p: { date: string; seconds: string; channels: string; peak: string; rms: string; noise: string; clipping: string }) =>
        `Last check on ${p.date}: ${p.seconds} s, ${p.channels}, peak ${p.peak}, average level (RMS) ${p.rms}, noise floor ${p.noise}, clipping ${p.clipping}.`,
      fine: 'The rules found nothing to fix in these numbers.',
      problems: 'What the rules found:',
      scope: 'This is only recording technique. It says nothing about acting, intonation or delivery.',
      stale: (days: number) => `That check is ${days} days old. Run a new one if you recorded again.`,
      openCheck: 'Open the recording check',
      mono: 'mono',
      stereo: 'stereo',
      multi: (n: number) => `${n} channels`
    },
    progress: {
      status: (level: number, rank: string, xp: number, toNext: number) =>
        `You are level ${level}, rank ${rank} (${xp} XP). ${toNext} XP to the next level.`,
      academyLoading: 'I haven’t read your course progress yet. Ask again in a moment.',
      openAcademy: 'Open the Academy',
      nothingStarted: 'You have no lesson in progress.',
      suggestions: 'Courses that suit you:',
      none: 'I have no new course to suggest right now.'
    },
    games: {
      prefs: 'Based on your game wizard answers:',
      mix: 'A general pick for now:',
      tryWizard: 'Answer the game wizard and I can pick for your taste.',
      marksHint: 'Mark them as want, played or not interested, and I’ll adjust.',
      empty: 'I have no game to suggest right now. You may have marked them all.'
    },
    lists: {
      want: 'Games you want to play:',
      played: 'Games you played:',
      interested: 'Courses you are interested in:',
      taken: 'Courses you started:',
      progress: (done: number, total: number) => `${done} of ${total} lessons`,
      academyLoading: 'Your course progress is still loading.',
      empty: 'Your lists are empty. Mark games and courses and they show up here.',
      open: 'Open my profile'
    }
  },

  recommend: {
    title: 'For you',
    nextTitle: 'Your next lesson',
    coursesTitle: 'Courses that suit you',
    gamesTitle: 'Game suggestions',
    signedOut: 'Sign in from the crew panel (top right) to get lesson and game suggestions that fit you.',
    loading: 'Looking at your progress…',
    noNext: 'No lesson in progress. Pick a course below to start.',
    noCourses: 'No new course to suggest right now.',
    noGames: 'No game to suggest right now.',
    openLesson: 'Open the lesson',
    openCourse: 'Open the course',
    continueCourse: (done: number, total: number) => `${done} of ${total} lessons done`,
    lessonCount: (n: number) => (n === 1 ? '1 lesson' : `${n} lessons`),
    levels: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as Record<string, string>,
    reasons: {
      continue: 'you are in the middle of it',
      check: 'fits your last recording check',
      level: 'matches your rank',
      new: 'not started yet'
    },
    basisPrefs: 'Chosen from your game wizard answers.',
    basisMix: 'A general pick.',
    tryWizard: 'Answer the game wizard to get picks for your taste.',
    wizardCta: 'Open the game wizard',
    fit: (score: number) => `${score}% fit`
  },

  library: {
    degraded: 'Your marks are saved in this browser for now: the member list isn’t set up on the server yet.',
    saveFailed: 'Couldn’t save that. Try again.',
    marks: {
      want: 'I want to play it',
      played: 'I played it',
      not_interested: 'Not interested'
    } as Record<string, string>,
    marksFor: (name: string) => `Your marks for ${name}`,
    bookmark: { add: 'I’m interested', on: 'Interested' },
    lists: {
      title: 'My lists',
      signedOut: 'Sign in from the crew panel (top right) to keep your lists.',
      tabs: { want: 'Games I want to play', played: 'Games I played', courses: 'Courses I’m interested in', taken: 'Lessons I took' },
      empty: {
        want: 'No games here yet. Use “I want to play it” on a game.',
        played: 'No games here yet. Use “I played it” on a game.',
        courses: 'No courses here yet. Use “I’m interested” on a course.',
        taken: 'You haven’t started a lesson yet.'
      },
      remove: 'Remove',
      undo: 'Undo',
      open: 'Open',
      notInterested: { title: 'Games I’m not interested in', hint: 'These are never suggested to you. Undo one to bring it back.' },
      loading: 'Loading…',
      lessonsDone: (done: number, total: number) => `${done} of ${total} lessons`,
      finished: 'Finished',
      started: 'In progress'
    }
  },

  home: {
    lead: "Started as a dubbing crew's signature site. Now it's a workshop for everyone who works with voice, story and games.",
    joinForum: 'Join the forum',
    findGame: 'Find me a game',
    listen: 'Listen to the crew',
    stop: 'Stop',
    workshop: 'Workshop',
    workshopIntro: 'Three bays. Hover one to look inside.',
    workshopIntroTouch: 'Three bays. Each one opens a different part of the station.',
    bays: {
      wizard: {
        title: 'Game Wizard',
        body: 'Five questions, three games that fit your mood, your time and your platform.',
        stat: (n: number) => (n === 1 ? '1 game indexed' : `${n} games indexed`),
        moods: 'Moods you can pick',
        cta: 'Start the wizard'
      },
      forum: {
        title: 'Forum',
        body: 'Voice acting, audio, writing, translation. Pull up a chair with people who know the craft.',
        stat: (n: number) => (n === 1 ? '1 thread' : `${n} threads`),
        latest: 'Latest threads',
        cta: 'Go to the forum'
      },
      trivia: {
        title: 'Trivia',
        body: 'A quick round on games, voice acting and the studio. Start with the question of the day.',
        stat: (n: number) => (n === 1 ? '1 question' : `${n} questions`),
        daily: 'Question of the day',
        right: 'Correct.',
        answer: (a: string) => `The answer: ${a}.`,
        cta: 'Start a round'
      }
    },
    crew: 'Crew',
    crewIntro: 'The voices behind the mic.',
    voice: 'Voice',
    fields: 'Fields',
    services: 'Services',
    servicesIntro: 'Professional work by the crew. For a project,',
    writeUs: 'write to us',
    academyTitle: 'Learn at the Academy',
    academyBody: 'Short courses from people who know the craft. Read the lessons, take the quizzes, keep your progress.',
    academyOpen: 'Browse courses',
    academyCta: 'Apply as an instructor'
  },

  wizard: {
    title: 'Game Wizard',
    lead: (n: number) => `${n} questions. At the end, three games that fit your mood, your time and your platform.`,
    count: (i: number, n: number) => `Question ${i} of ${n}`,
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    show: 'Show my games',
    steps: {
      platforms: { q: 'Which platforms do you play on?', hint: "Pick as many as you like. Skip it and we'll search them all." },
      moods: { q: 'What do you want to feel tonight?', hint: 'Pick up to two.' },
      session: { q: 'How much time do you have?', hint: 'Think of a single session.' },
      difficulty: { q: 'How hard should it push you?', hint: "Be honest, nobody's watching." },
      players: { q: 'Who are you playing with?', hint: 'Co-op counts.' },
      turkish: { q: 'Do you need Turkish support?', hint: 'A dub or subtitles.' }
    },
    platforms: {
      pc: 'PC',
      playstation: 'PlayStation',
      xbox: 'Xbox',
      switch: 'Nintendo Switch',
      mobile: 'Mobile'
    } as Record<string, string>,
    moods: {
      action: 'Adrenaline',
      story: 'Lost in a story',
      explore: 'Exploring',
      chill: 'Winding down',
      brain: 'A puzzle to chew on',
      horror: 'Tension and fear',
      social: 'Laughing with friends'
    } as Record<string, string>,
    sessions: { short: 'Half an hour', medium: 'An hour or two', long: 'All night' } as Record<string, string>,
    difficulties: { 1: 'Relaxed', 2: 'Balanced', 3: 'Punishing' } as Record<number, string>,
    players: { solo: 'Just me', group: 'With friends', any: "Doesn't matter" } as Record<string, string>,
    turkish: { required: 'Yes, required', any: "Doesn't matter" } as Record<string, string>,
    fit: (n: number) => `${n}% fit`,
    fitTitle: 'How well it fits your answers',
    reasons: {
      moods: (list: string) => `You asked for ${list}. This delivers exactly that.`,
      session: {
        short: 'Fits a half-hour session.',
        medium: 'Fits an evening of an hour or two.',
        long: 'Deep enough for a long night.'
      } as Record<string, string>,
      difficulty: (label: string) => `Difficulty matches: ${label.toLowerCase()}.`,
      group: 'Plays with friends.',
      dub: 'Has a Turkish dub.'
    },
    and: 'and',
    onRawg: 'View on RAWG',
    noMatchTitle: 'No match on those platforms',
    noMatch: 'None of the indexed games run on the platforms you picked. Add a platform and try again.',
    changePlatforms: 'Change platforms',
    again: 'Start over',
    askForum: 'Ask the forum',
    footnote: (n: number) => `Picks come from ${n} games hand-tagged by the Hasar crew. Game details from`
  },

  trivia: {
    title: 'Trivia',
    lead: 'A quick round on games, voice acting and the studio. Fast answers earn bonus points.',
    category: 'Category',
    categories: { all: 'All', games: 'Games', voice: 'Voice acting', studio: 'Studio' } as Record<string, string>,
    rules: (n: number, s: number) =>
      `Up to ${n} questions, ${s} seconds each. A right answer is worth 100 points, plus 5 for every second left.`,
    best: (n: number) => `Your best in this browser: ${n} points`,
    start: 'Start a round',
    count: (i: number, n: number) => `Question ${i} of ${n}`,
    points: (n: number) => `${n} points`,
    timeLeft: 'Time left',
    right: 'Correct.',
    wrong: 'Wrong.',
    timeout: "Time's up.",
    next: 'Next question',
    finish: 'See your score',
    summary: (right: number, total: number) => `${right} of ${total} right.`,
    record: 'New record!',
    recordWas: (n: number) => `Your record is ${n} points.`,
    again: 'Play again',
    change: 'Change category'
  },

  forum: {
    title: 'Forum',
    lead: 'A workbench for voice actors, audio engineers, writers, translators and players.',
    categoriesLabel: 'Categories',
    latest: 'Latest threads',
    threadCount: (n: number) => (n === 1 ? '1 thread' : `${n} threads`),
    lastActivity: (when: string) => `Active ${when}`,
    replies: (n: number) => (n === 1 ? '1 reply' : `${n} replies`),
    pinned: 'Pinned',
    empty: 'No threads here yet. Start the first one.',
    newThread: 'New thread',
    signInHint: 'Sign in from the crew panel, or right here, to start a thread.',
    demoTitle: 'Demo mode.',
    demoBody: 'What you write stays in this browser and nobody else sees it. Discord accounts and a shared forum open when the server (Supabase) is connected.',
    offlineTitle: 'Comms down.',
    loadFailed: "The forum server didn't answer. Check your connection and try again.",
    formerMember: 'Former member',
    hiddenTag: 'Hidden',
    rulesTitle: 'House rules',
    rules: [
      'Critique the work, not the person.',
      "Don't share someone else's recording, script or translation without permission.",
      "No personal details: phone numbers, addresses or ID numbers, yours or anyone else's.",
      'Quality over quantity. No ads, no spam.'
    ],
    mod: {
      tools: 'Moderation',
      pin: 'Pin thread',
      unpin: 'Unpin',
      pinned: 'Thread pinned.',
      unpinned: 'Thread unpinned.',
      hideThread: 'Hide thread',
      showThread: 'Show thread again',
      threadHidden: 'Thread hidden. Only moderators can see it now.',
      threadShown: 'Thread visible again.',
      hidePost: 'Hide',
      showPost: 'Show again',
      postHidden: 'Post hidden.',
      postShown: 'Post visible again.'
    },
    pii: {
      kinds: {
        email: 'an e-mail address',
        phone: 'a phone number',
        iban: 'an IBAN',
        nationalId: 'an ID number',
        card: 'a card number'
      } as Record<string, string>,
      warnTitle: 'Personal details?',
      warn: (what: string) =>
        `This looks like ${what}. Posts are public. If it's yours and you mean to share it, go ahead; if it's someone else's, take it out.`,
      blockedTitle: "This can't be posted",
      blocked: (what: string) => `It contains ${what}. Remove it, then post again.`,
      edit: 'Edit the message',
      postAnyway: 'Post anyway'
    },
    reset: 'Reset demo data',
    resetConfirm: 'This deletes what you wrote.',
    resetYes: 'Yes, reset',
    cancel: 'Cancel',
    roles: { admin: 'Admin', moderator: 'Moderator', instructor: 'Instructor', member: '' } as Record<string, string>,
    report: 'Report',
    reportReason: 'Reason for reporting',
    reasons: ['Spam or advertising', 'Insult or harassment', 'Copyright violation', 'Off topic'],
    reported: 'Your report was sent to the moderators.',
    reply: 'Write a reply',
    sendReply: 'Post reply',
    replyPosted: 'Reply posted.',
    category: 'Category',
    pickCategory: 'Pick a category',
    threadTitle: 'Title',
    titlePlaceholder: 'Your question or topic in one sentence',
    message: 'Message',
    create: 'Start thread',
    errors: {
      'auth-required': 'Sign in first to do that.',
      'category-required': 'Pick a category.',
      'title-short': (n: number) => `The title needs at least ${n} characters.`,
      'title-long': (n: number) => `The title can be at most ${n} characters.`,
      'body-short': (n: number) => `The message needs at least ${n} characters.`,
      'body-long': (n: number) => `The message can be at most ${n} characters.`,
      'name-short': (n: number) => `A callsign needs at least ${n} characters.`,
      'name-long': (n: number) => `A callsign can be at most ${n} characters.`,
      'name-chars': 'Use only letters, numbers, dots, dashes and underscores.',
      'name-taken': 'That callsign is taken. Try another.',
      'thread-missing': 'This thread no longer exists.',
      'rate-limited': "You're posting fast. Wait a few minutes, then try again.",
      forbidden: "Your account can't do that.",
      'last-admin': "You're the last admin. Make someone else admin first.",
      network: "The forum server didn't answer. Check your connection and try again.",
      failed: 'Something went wrong. Try again.'
    }
  },

  academy: {
    title: 'Academy',
    lead: 'Short courses from people who know the craft. Pick one, read at your own pace and test yourself with a quiz.',
    demoTitle: 'Demo mode.',
    demoBody: 'The courses are a sample, and your progress stays in this browser. The real catalogue opens when the server (Supabase) is connected.',
    offlineTitle: 'Comms down.',
    loadFailed: "The Academy didn't answer. Check your connection and try again.",
    empty: 'No courses yet. Check back soon.',
    levels: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
    by: (name: string) => `By ${name}`,
    lessons: (n: number) => (n === 1 ? '1 lesson' : `${n} lessons`),
    minutes: (n: number) => `${n} min`,
    progress: (done: number, total: number) => `${done}/${total} lessons`,
    progressLabel: 'Course progress',
    course: {
      lessonsTitle: 'Lessons',
      noLessons: 'This course has no lessons yet.',
      start: 'Start',
      resume: 'Continue',
      review: 'Review from the start',
      done: 'Done',
      quizTag: 'Quiz',
      completedTitle: 'Course complete.',
      completedBody: 'You finished every lesson. Open any of them to read it again.'
    },
    lesson: {
      position: (n: number, total: number) => `Lesson ${n} of ${total}`,
      pagerLabel: 'Lesson navigation',
      previous: 'Previous lesson',
      next: 'Next lesson',
      backToCourse: 'Back to the course',
      finish: 'Finish lesson',
      finished: 'Lesson finished.',
      imageMissing: 'The image could not be loaded.',
      signInTitle: 'Sign in to save your progress',
      signInBody: 'Reading is open to everyone. Sign in to mark lessons as finished and keep your place.',
      signInQuiz: (n: number) => `This lesson has a ${n}-question quiz. Sign in to take it and keep your progress.`,
      quizTitle: 'Quiz',
      quizIntro: (n: number, pct: number) => `${n} questions. Get at least ${pct}% right to finish the lesson.`,
      alreadyPassed: 'You passed this quiz before. You can take it again.',
      answerAll: 'Answer every question before sending.',
      submit: 'Send answers',
      right: 'Correct',
      wrong: 'Not quite',
      passed: 'Quiz passed',
      failed: 'Not passed yet',
      score: (score: number, total: number) => `${score} of ${total} right.`,
      failedHint: 'Read the lesson again and give it another go.',
      tryAgain: 'Try again',
      retake: 'Take it again'
    },
    becomeInstructor: 'Become an instructor',
    check: {
      title: 'Recording check',
      crumb: 'Recording check',
      lead: 'Pick a recording and see how it measures up against the delivery file basics: level, clipping, noise and format.',
      cardBody: 'Measure a recording on your own device: level, clipping, noise and format. The file never leaves your browser.',
      cardOpen: 'Check a recording',
      lessonLink: 'Check your recording',
      privacy:
        'Your file never leaves this browser. It is measured on your device; the file, its sound and its name are not uploaded or kept. If you are signed in, only the measured numbers and findings are kept in this browser so you can ask E.V.A about them later.',
      scopeTitle: 'What this tool does not measure',
      scope:
        'It only looks at recording technique (levels, clipping, noise, format). It says nothing about acting, intonation, pronunciation or pacing. A clean recording can still be a weak read, and the other way round.',
      pick: 'Choose an audio file',
      pickHint: (max: number) => `WAV is best. Any format your browser can play works, up to ${mb(max)}.`,
      busy: { reading: 'Reading the file…', decoding: 'Decoding the audio…', measuring: 'Measuring…' },
      errors: {
        size: (max: number) => `The file is too big (at most ${mb(max)}).`,
        type: 'That does not look like an audio file.',
        decode: "Your browser couldn't read this audio. Try a WAV file.",
        unsupported: "This browser can't decode audio files.",
        failed: 'Something went wrong while measuring. Try again.'
      },
      resultTitle: 'Measurements',
      measures: {
        duration: 'Duration',
        channels: 'Channels',
        sampleRate: 'Sample rate',
        format: 'File format',
        peak: 'Peak level',
        rms: 'Average level (RMS)',
        clipping: 'Clipped samples',
        noise: 'Noise floor (estimate)',
        silence: 'Near-silent part',
        dc: 'DC offset'
      },
      seconds: (n: string) => `${n} s`,
      unknown: 'unknown',
      notWav: 'not WAV (compressed or unknown)',
      decodedRate: (hz: string) => `${hz} Hz (as decoded)`,
      clippingValue: (pct: string, run: number) => `${pct} (longest run ${run})`,
      findingsTitle: 'What the rules found',
      level: { ok: 'OK', warn: 'Warning', problem: 'Problem' },
      findings: {
        ok: { title: 'Levels look fine', fix: 'Nothing to fix in these numbers. Listen once on headphones before you deliver.' },
        empty: { title: 'The file has no audio', fix: 'Pick a different file or record again.' },
        'too-short': { title: 'Very short recording', fix: 'Under 1 second is too short to measure reliably. Check a longer take.' },
        clipping: {
          title: 'Clipping',
          fix: 'Lower the gain a little and record again. Clipped peaks cannot be repaired afterwards.'
        },
        'hot-peak': {
          title: 'The peak is very hot',
          fix: 'Lower the gain a little so the loudest peak stays under -1 dBFS (about -12 to -6 is comfortable).'
        },
        'too-quiet': {
          title: 'The level is very low',
          fix: 'Raise the input gain a little or move closer to the mic, then record again. Boosting later boosts the noise too.'
        },
        'noise-high': {
          title: 'Background noise is audible',
          fix: 'Switch off fans and other noise sources, move closer to the mic and record again.'
        },
        'noise-problem': {
          title: 'Background noise is high',
          fix: 'Find the noise source (fan, computer, street) and switch it off, then record again. Software cleanup would damage the voice.'
        },
        'low-sample-rate': { title: 'Low sample rate', fix: 'Set your recorder to 48 kHz and record again.' },
        multichannel: {
          title: 'More than one channel',
          fix: 'Speech from one mic only needs mono. Record or export a single channel.'
        },
        'bit-depth': { title: 'Bit depth below 24-bit', fix: 'Set your recorder to 24-bit if it can, and export as WAV.' },
        'not-wav': {
          title: 'Not a WAV file',
          fix: 'Record or export uncompressed WAV for delivery. Compressed files lose detail.'
        },
        'dc-offset': {
          title: 'The waveform sits off centre',
          fix: 'Your recorder adds a constant offset. Check the cable and interface, or tell the editor so it can be removed later.'
        },
        'mostly-silent': {
          title: 'Mostly silence',
          fix: 'Check that the mic was on, and trim long gaps if the other side asks for it.'
        }
      } as Record<FindingId, { title: string; fix: string }>,
      another: 'Check another file',
      eva: {
        title: 'Ask E.V.A',
        intro: 'E.V.A can read these numbers and tell you the two most important fixes. Only the numbers and your note are sent. Never the file.',
        noteLabel: 'A note for E.V.A (optional)',
        noteHint: (max: number) => `What would you like to say about this delivery? Up to ${max} characters.`,
        ask: 'Ask E.V.A',
        asking: 'E.V.A is answering…',
        stop: 'Stop',
        question: 'Please assess this recording against the delivery criteria and tell me the two most important fixes.',
        noteIntro: 'My note:',
        answerTitle: 'E.V.A says',
        answerNote: 'E.V.A can be wrong. If her comment disagrees with the table, trust the numbers in the table.',
        unavailable: "E.V.A can't answer right now. The results above are complete without her.",
        piiTitle: 'Personal details in your note',
        piiWarn: (what: string) => `Your note looks like it has ${what}. It will be hidden before sending, but you can edit it first.`,
        piiBlocked: (what: string) => `Your note has ${what}. Remove it and ask again.`,
        edit: 'Edit the note',
        sendAnyway: 'Ask anyway'
      }
    },
    apply: {
      title: 'Become an instructor',
      lead: 'Teach what you know. Tell us your field and what you would like to teach; an admin reads every application.',
      crumb: 'Apply',
      signIn: 'Sign in to apply',
      checking: 'Checking your account…',
      alreadyTitle: "You're already an instructor",
      alreadyBody: 'Your account can already teach here. Nothing to send.',
      backToAcademy: 'Back to the Academy',
      field: 'Field of expertise',
      fieldHint: 'One short line, like “Subtitling” or “Game audio”.',
      pitch: 'What would you like to teach?',
      pitchHint: (min: number, max: number) => `${min} to ${max} characters: topics, who it is for, how you would teach it.`,
      count: (n: number, max: number) => `${n}/${max}`,
      link: 'Portfolio link (optional)',
      linkHint: 'A page with your work. Must start with https://',
      privacy: 'An admin reads this. Do not include ID numbers, bank or card details.',
      submit: 'Send application',
      sending: 'Sending…',
      sent: 'Application sent. An admin will take a look.',
      problems: {
        'field-short': (n: number) => `Write your field in at least ${n} characters.`,
        'field-long': (n: number) => `Keep the field under ${n} characters.`,
        'pitch-short': (n: number) => `Tell us a little more: at least ${n} characters.`,
        'pitch-long': (n: number) => `Keep it under ${n} characters.`,
        'link-invalid': 'The link must be a full address starting with https://'
      },
      pending: {
        title: 'Application under review',
        body: (date: string) => `You sent it on ${date}. You'll see the result here once an admin decides.`
      },
      approved: {
        title: 'Application approved',
        body: 'Welcome to the teaching crew.',
        gone: 'Your last application was approved, but your account is a plain member again. You can apply once more.'
      },
      rejected: {
        title: 'Application not approved',
        body: 'This time it did not go through. You can improve it and apply again.',
        note: 'Note from the admin'
      },
      yourApplication: 'Your application',
      loadFailed: "We couldn't load your application. Check your connection and try again."
    },
    errors: {
      'sign-in': 'Sign in first to save your progress.',
      'not-found': "That lesson isn't here anymore.",
      'quiz-required': 'This lesson is finished by passing its quiz.',
      invalid: "Your answers didn't match the quiz. Reload the lesson and try again.",
      'already-pending': 'You already have an application waiting for a decision.',
      'already-instructor': 'Your account is already an instructor.',
      'already-decided': 'Someone already decided this application. The list was refreshed.',
      'slug-taken': 'Another course already uses that address. Pick a different one.',
      conflict: 'Someone changed this at the same time. Reload and try again.',
      forbidden: 'Only admins can do this.',
      failed: 'Something went wrong. Try again.'
    }
  },

  notFound: {
    title: 'No signal',
    body: "The page you're looking for isn't here. The link may be old, or the thread was removed.",
    home: 'Back to the bridge',
    linksTitle: 'Places you may be looking for',
    academy: 'Academy',
    forum: 'Forum',
    privacy: 'Privacy'
  },

  errors: {
    title: 'Something went wrong',
    body: 'This page hit a problem and stopped. Nothing you did is lost on the server. Reloading usually fixes it.',
    reload: 'Reload the page',
    home: 'Back to the home page',
    staleTitle: 'A new version is out',
    staleBody: 'Part of the site could not be loaded, most likely because it was updated while this page was open. Reload to get the new version.',
    staleReload: 'Reload'
  },

  covers: {
    title: 'Cover',
    hint: 'A picture shown on the course card and page, or at the top of a lesson. Pick a ready-made one, upload your own or paste an address.',
    presets: 'Ready-made covers',
    none: 'No cover',
    address: 'Cover address',
    addressHint: 'An address starting with https:// or a site path such as media/academy/cover.webp.',
    preview: 'Preview',
    invalid: 'The cover must be a ready-made one, an https:// address or a media/ path, with no spaces or quotes, at most 500 characters.',
    unsaved: 'The rest was saved, but the cover was not: the database needs the covers SQL (supabase/academy-covers.sql) to be run first.',
    lessonFallback: 'Without a cover the lesson shows its course cover.'
  },

  privacy: {
    title: 'Privacy',
    updated: 'Last updated',
    updatedDate: '2026-12-01',
    lead: 'This page says in plain words what the site keeps, where, and who can see it. We only write what we know. Where we do not know something, we say so.',
    sections: [
      {
        id: 'data',
        title: 'What we keep',
        body: [
          'You can browse the site without signing in; then nothing about you is saved on our side. When you sign in, this is kept on the server (Supabase):'
        ],
        items: [
          'Profile: the name, display name, avatar address and ID that your sign-in method gives (for Discord: the Discord ID, username, display name and avatar), plus your role, specialties and the profile background if you chose one. Profiles can be read by everyone, except the Discord ID, which stays in the system and is not shown to others. You can change your username in the crew panel.',
          'Forum: your threads, replies and reports. Threads and replies are public unless hidden; reports are seen by moderators.',
          'Academy: the lessons you finished and your quiz scores (only you see them), and an instructor application if you send one: field, pitch, link, the decision and the note (you and the admins see it).',
          'Experience points: the events that gave you points (only you see them).',
          'Library: your marks on games ("want to play", "played", "not for me") and courses ("interested"), used to personalise suggestions. Only you see them, and they are deleted with your account.',
          'Moderation log: actions by moderators and admins, such as role changes, are recorded. Moderators and admins can read the log.',
          'E.V.A event log: a question with personal data masked (at most 300 characters), the mode, the source, the time taken and your vote. No user ID and no IP address is stored. Moderators and admins read it, and rows are deleted after 90 days.'
        ]
      },
      {
        id: 'email',
        title: 'Signing in with e-mail',
        body: [
          'If you sign in with an e-mail address, the address is kept only by the identity provider (Supabase Auth). It is not copied into your profile, so it is not shown on the forum or anywhere else on the site.'
        ]
      },
      {
        id: 'voice',
        title: 'Your voice file',
        body: [
          'The audio file you pick in the recording check never leaves your browser. It is decoded and measured on your own device; the file, its samples and its name are not sent or saved anywhere.',
          'Only if you press "Ask E.V.A" do some things go out: the measured numbers, the titles of the findings and the optional note you wrote (at most 500 characters, with e-mail, phone, ID, IBAN and card numbers masked).'
        ]
      },
      {
        id: 'eva',
        title: 'E.V.A and the language model',
        body: [
          'E.V.A answers most questions in your browser from the site\'s own knowledge. When AI answers are on (the crew has switched them on and you have not turned them off in the chat), your message goes to the language model provider (Groq): the last six turns of the chat and your new question. E-mail, phone, ID, IBAN and card numbers are masked first and each turn is cut to 2000 characters. This masking is a pattern check: it does not recognise a name, an address or a story, so do not write those in the chat.',
          'Along with it go a few entries from the knowledge base, the crew name, the contact e-mail, the service names and your language. The site\'s code does not store the chat text. What the provider does with it on its side, we do not know.',
          'The permission "E.V.A may use my profile" (stored as hasar:eva-profile) is off by default. While it is off, your profile summary is used only in your browser, for local answers and suggestions. If you turn it on, a short, limited profile summary is also sent to the language model to personalise answers. You can turn it off again whenever you like.',
          'If you switch on E.V.A\'s optional in-browser model, its library is downloaded from jsDelivr and the model files from Hugging Face. What you write to that model stays in the page.'
        ]
      },
      {
        id: 'browser',
        title: 'What stays in your browser',
        body: [
          'These are saved on your own device, in the browser\'s storage (the names start with hasar:). You can remove them by clearing the site\'s data in your browser. Items under "this tab" are removed when the tab closes.'
        ],
        rows: [
          ['hasar:locale', 'Chosen language.'],
          ['hasar:sound, hasar:volume, hasar:motion', 'Sound, volume and animation settings.'],
          ['hasar:trivia-best', 'Your best trivia score.'],
          ['hasar:eva:voice, hasar:eva:ai', 'Your E.V.A settings: voice and AI answers.'],
          ['hasar:last-check', 'The last recording check: only the measurements and rule findings, never the file or the sound.'],
          ['hasar:wizard-prefs', 'Your last choices in the game wizard.'],
          ['hasar:eva-profile', 'Your permission for E.V.A to use your profile (off by default).'],
          ['hasar:library', 'Your library marks while you are signed out. When you sign in they are moved to your account.'],
          ['Streak count', 'In demo mode only (when the site runs without its server): the daily streak is counted in the browser.'],
          ['Sign-in session', 'The Supabase library keeps your session in the browser\'s storage (keys starting with sb-) so you stay signed in.'],
          ['Demo mode', 'When the site runs without its server, forum posts, progress and points are kept in this browser instead (keys such as hasar:forum, hasar:academy-progress, hasar:xp).'],
          ['Admin settings', 'Only for admins: connection keys typed in the admin panel (hasar:admin-connections) stay in that admin\'s browser.'],
          ['This tab: hasar:eva:log', 'The E.V.A chat of the current tab.'],
          ['This tab: hasar:booted, hasar:auth-return', 'Whether the intro was shown, and the page to return to after signing in.'],
          ['This tab: hasar:eva:offered, hasar:xp-daily, hasar:xp-profile', 'Whether E.V.A has offered the profile permission in this tab, and that the daily visit and profile points were already asked for in this tab.'],
          ['hasar:auth-return-email', 'For e-mail sign-in, the page to return to if the link opens in a new tab. It expires after an hour.']
        ]
      },
      {
        id: 'cookies',
        title: 'Cookies',
        body: [
          'The site does not use its own tracking or analytics cookies, and its code has no analytics or advertising script. To keep you signed in, the Supabase library uses the browser\'s storage (see above). Files the site loads from other companies (next section) are handled by those companies; we do not control or know their cookie practices.'
        ]
      },
      {
        id: 'third',
        title: 'Other companies involved',
        body: ['These parties receive data when the site is used:'],
        items: [
          'Discord and Google: only when you use them to sign in. The site sends nothing of its own beyond the return address.',
          'Supabase: database, sign-in, file storage and the E.V.A function. It holds everything listed under "What we keep".',
          'Hosting provider: serves the site files, so it sees ordinary web requests.',
          'Groq: the language model behind E.V.A\'s AI answers (see above).',
          'Google Fonts: the site\'s typefaces are loaded from Google when a page opens.',
          'Game covers and profile pictures are loaded from their providers\' servers (for example Steam for game covers).',
          'For every file loaded from another company, your browser asks that company\'s server, so your IP address and browser details reach it.'
        ],
        body2: ['We do not know the country where these companies process data, or the exact terms we have with each of them, so we do not state them here.'],
        mail: 'Write to us for details'
      },
      {
        id: 'rights',
        title: 'Your choices',
        body: [
          'You can delete your account yourself: open the crew panel, go to Account and press "Delete my account". Your profile, progress, points, instructor applications, reports and library marks are deleted. Courses you own are deleted with their lessons. Your forum threads and replies stay, signed "former member". Moderation log rows stay without a link to you, but a username written inside a log entry can remain.',
          'There is no automatic way yet to see, correct or export your data. For these and any other request, write to us.'
        ],
        mail: 'Write to us'
      },
      {
        id: 'retention',
        title: 'How long things are kept',
        body: [
          'We only state what is known. The E.V.A event log is deleted after 90 days. Browser items stay until you clear them (tab items until the tab closes). For other records no separate period has been set; they stay until the account is deleted, apart from what the previous section says remains.'
        ]
      }
    ] as Array<{ id: string; title: string; body: string[]; items?: string[]; rows?: string[][]; body2?: string[]; mail?: string }>,
    contactLead: 'Questions about this page or your data'
  },

  footer: {
    contact: 'Contact',
    games: 'Game data: RAWG',
    ui: 'Interface: Arwes',
    admin: 'Station admin'
  },

  admin: {
    title: 'Station admin',
    lead: 'Edit the site’s content and look after the forum.',
    modes: {
      live: 'Live: saving puts changes on the site immediately, for everyone.',
      local: 'Local files: saving writes to public/content/ on this computer. Commit those files to put them online.',
      static: 'Read-only: this copy of the site has no server. Edit with npm run dev, or connect Supabase.'
    } as Record<'live' | 'local' | 'static', string>,
    signedInAs: (name: string, role: string) => `Signed in as ${name} (${role}).`,
    databaseOffline:
      "Supabase didn't answer, so the site is showing the content files from the repository. Saving will fail until the server is back.",
    gate: {
      title: 'Crew only',
      signIn: 'Sign in with Discord. The admin panel opens for accounts with the admin or moderator role.',
      noRole: (username: string) => `You're signed in as @${username}, but this account has no admin or moderator role.`,
      firstAdmin:
        'An admin can give you a role under Members. For the very first admin, run this once in Supabase (SQL Editor):'
    },
    tabs: {
      games: 'Games',
      trivia: 'Trivia',
      crew: 'Crew',
      services: 'Services',
      site: 'Site',
      reports: 'Reports',
      members: 'Members',
      log: 'Log',
      setup: 'Setup',
      works: 'Our work',
      voices: 'Voice lines',
      eva: 'E.V.A',
      applications: 'Applications',
      academy: 'Academy'
    } as Record<string, string>,
    sections: 'Admin sections',
    search: 'Search',
    add: {
      games: 'Add game',
      trivia: 'Add question',
      crew: 'Add crew member',
      services: 'Add service',
      works: 'Add work',
      voices: 'Add line',
      faq: 'Add question'
    } as Record<string, string>,
    newItem: 'New item',
    save: 'Save',
    saving: 'Saving…',
    savedLive: 'Saved. It’s on the site now.',
    savedLocal: (file: string) => `Saved to ${file}.`,
    saveErrors: {
      forbidden: 'The server refused the save. Your account needs the admin role.',
      network: "The server didn't answer. Nothing was saved; try again.",
      'read-only': 'This copy of the site is read-only. Edit with npm run dev, or connect Supabase.',
      failed: 'Saving failed. Try again.'
    } as Record<'forbidden' | 'network' | 'read-only' | 'failed', string>,
    cancel: 'Cancel',
    close: 'Close editor',
    delete: 'Delete',
    deleteConfirm: 'Delete this from the site?',
    deleteYes: 'Yes, delete',
    deleted: 'Deleted.',
    moveUp: 'Move up',
    moveDown: 'Move down',
    empty: 'Nothing here yet.',
    noResults: 'No matches.',
    required: (field: string) => `${field} is required.`,
    duplicate: (name: string) => `${name} is already in the list.`,
    english: 'English',
    turkish: 'Turkish',
    copy: 'Copy',
    copied: 'Copied.',
    voicesIntro:
      'Lines play when someone rests the pointer on the wave on the home page (or taps “Hear a crew voice”). One is picked at random each time.',
    eva: {
      intro:
        'E.V.A is the assistant in the bottom-right corner. She answers from the questions below first, then from the services, crew, works and games already on the site.',
      settings: 'Assistant',
      name: 'Name',
      greeting: 'First message',
      fallback: 'When she has no answer',
      fallbackHint: 'A button to e-mail the crew (Site → contact e-mail) is shown with it.',
      voice: 'Voice',
      voiceEnabled: 'Read answers aloud',
      voiceEnabledHint: 'Visitors can mute her with the speaker button in the chat. It works even when interface sounds are off.',
      voiceFor: (lang: string) => `Voice (${lang})`,
      voiceDefault: 'First voice for the language',
      voiceHint: 'Voices come from the visitor’s browser and system, so they differ between devices. If the chosen one is missing, the first voice for the language is used.',
      pitch: 'Pitch',
      rate: 'Speed',
      test: 'Test',
      testLine: {
        en: 'Hello, I am E.V.A. How can I help you today?',
        tr: 'Merhaba, ben E.V.A. Bugün sana nasıl yardımcı olabilirim?'
      } as Record<string, string>,
      remote: 'AI answers (Groq)',
      remoteEnabled: 'Answer with a large language model',
      remoteEnabledHint:
        'E.V.A writes each answer with an AI (gpt-oss-120b on Groq), using the questions and site information it finds. The question and that information are sent to Groq, a US company; e-mail addresses, phone numbers and other personal data are removed first. It needs the server side from the README (a key in .env while testing). If it fails, E.V.A gives the quick answer. Switched off, nothing leaves the visitor’s browser.',
      model: 'Language model',
      modelEnabled: 'Offer the AI model to visitors',
      modelEnabledHint:
        'Only offered when AI answers are off or not available. Visitors download it once (0.5 to 0.8 GB) when they choose “AI model”. It runs in their browser; the answer is written on their device and nothing is sent.',
      semantic: 'Smart search',
      semanticEnabled: 'Match questions by meaning too',
      semanticEnabledHint:
        'Loads a small model (about 120 MB, once) in the visitor’s browser when the chat opens, so “I lost my parcel” can find the delivery answer. Until it is ready, and if it fails, E.V.A matches by words only.',
      semanticId: 'Search model',
      semanticIdHint: 'A multilingual e5 embedding model on Hugging Face with ONNX weights. Default: Xenova/multilingual-e5-small. Other models may need different text prefixes.',
      modelId: 'Model',
      modelIdHint: 'A chat model on Hugging Face with ONNX weights (onnx-community). Default: onnx-community/Qwen2.5-0.5B-Instruct.',
      faq: 'Questions and answers',
      faqIntro: 'Write the answers the way E.V.A should say them. Keywords are other ways people ask; both languages are searched.',
      question: 'Question',
      keywords: 'Keywords',
      keywordsHint: 'Comma separated, e.g. price, fee, how much',
      answer: 'Answer',
      link: 'Button link',
      linkHint: 'Optional: a page like /forum or /wizard, or an address.',
      stats: {
        title: 'Statistics',
        intro: 'What visitors asked E.V.A. Questions are stored anonymously (personal data removed) for up to 90 days.',
        period: 'Period',
        last: (days: number) => `Last ${days} days`,
        loading: 'Loading statistics…',
        failed: 'The statistics could not be loaded. Only admins and moderators can read them.',
        retry: 'Try again',
        localOnly: 'Supabase is not connected, so only questions asked in this browser are counted.',
        off: 'This build has no database, so nothing is recorded.',
        truncated: 'There are more events than could be loaded; the numbers are a lower bound.',
        empty: 'No questions in this period yet.',
        total: 'Questions',
        deflection: 'Answered without a person',
        deflectionHint: 'No “write to the crew” offered',
        fallback: 'Not understood',
        fallbackHint: 'Answered with the fallback message',
        smart: 'Smart search used',
        up: '👍 Helpful',
        down: '👎 Not helpful',
        ratio: 'Share of 👍',
        median: 'Median response time',
        handoffClicks: '“Write to the crew” clicks',
        unanswered: 'Top unanswered questions',
        unansweredEmpty: 'Every question had an answer.',
        times: (n: number) => `${n}×`,
        addFaq: 'Add as FAQ',
        disliked: 'Answers with most 👎',
        dislikedEmpty: 'Nobody has voted 👎 in this period.',
        noEntry: 'No matching entry',
        dislikedMeta: (down: number, up: number, asked: number) => `👎 ${down} · 👍 ${up} · asked ${asked}×`
      }
    },
    media: {
      upload: { audio: 'Upload audio', image: 'Upload image' } as Record<string, string>,
      uploading: 'Uploading…',
      remove: 'Remove',
      errors: {
        type: () => 'That file type isn’t allowed. Audio: mp3, ogg, webm, wav, m4a. Images: jpg, png, webp, gif.',
        size: (max: number) => `The file is too big (at most ${mb(max)}).`,
        forbidden: () => 'The server refused the upload. Your account needs the admin role.',
        network: () => "The server didn't answer. Try again.",
        'read-only': () => 'Uploads need npm run dev or Supabase. Paste an address instead.',
        failed: () => 'The upload failed. Try again.'
      } as Record<string, (max: number) => string>
    },
    bulk: {
      open: 'Add many',
      title: 'Add many games',
      label: 'One game per line',
      placeholder: 'Hades\nDisco Elysium | Best writing in any RPG\nhttps://store.steampowered.com/app/1145360/Hades/',
      hint: 'Names or Steam store links. Add “| a note” after a name to set the recommendation. Rows pasted from a spreadsheet work too (first column).',
      search: 'Find games',
      searching: 'Searching RAWG…',
      summary: (found: number, dupes: number, missing: number) =>
        [`${found} found`, dupes ? `${dupes} already in the list` : '', missing ? `${missing} not found` : ''].filter(Boolean).join(', ') + '.',
      status: {
        waiting: 'Waiting',
        searching: 'Searching',
        found: 'New',
        duplicate: 'Already in list',
        missing: 'Not found',
        failed: 'Error'
      } as Record<string, string>,
      include: (name: string) => `Add ${name}`,
      other: (name: string) => `Other matches for ${name}`,
      add: (n: number) => (n === 1 ? 'Add 1 game' : `Add ${n} games`),
      added: (n: number) => (n === 1 ? '1 game added.' : `${n} games added.`),
      after:
        'Moods, players, session length and difficulty are guessed from RAWG’s genres and tags, and the recommendation starts as RAWG’s description. Check them in each game when you have a minute.'
    },
    fields: {
      name: 'Name',
      year: 'Year',
      genres: 'Genres',
      genresHint: 'Separate with commas.',
      platforms: 'Platforms',
      moods: 'Moods',
      difficulty: 'Difficulty',
      session: 'Session length',
      players: 'Players',
      turkish: 'Turkish support',
      why: 'Why we recommend it',
      image: 'Cover image URL',
      imageHint: 'Leave empty to use the Steam cover.',
      steamAppId: 'Steam App ID',
      steamHint: 'The number in the game’s Steam store address.',
      rawgSlug: 'RAWG slug',
      metacritic: 'Metacritic',
      category: 'Category',
      question: 'Question',
      correct: 'Correct answer',
      wrong: (n: number) => `Wrong answer ${n}`,
      explanation: 'Explanation',
      role: 'Role',
      voice: 'Voice',
      fieldsOfWork: 'Fields',
      demo: 'Demo recording',
      demoHint: 'A file in public/sounds/, e.g. sounds/demo.mp3',
      description: 'Description',
      crewName: 'Dubbing team name',
      holdSeconds: 'Voice line delay (seconds)',
      holdSecondsHint: 'How long the pointer rests on the hero wave before a voice line opens. 1 to 10.',
      title: 'Title',
      credit: 'What we did',
      creditHint: 'e.g. Turkish dub, four voices',
      cover: 'Cover image',
      coverHint: 'Upload a picture or paste an address. Landscape works best.',
      link: 'Link',
      linkHint: 'YouTube, Steam, itch.io… (optional)',
      linkInvalid: 'The link has to start with https://',
      featured: 'Featured: show first, with a star',
      speaker: 'Speaker',
      speakerHint: 'Usually a crew member’s name.',
      voiceRole: 'Character or style',
      voiceRoleHint: 'e.g. Villain, Narrator (optional)',
      line: 'Line',
      recording: 'Recording',
      recordingHint: 'Upload an audio file or paste an address. Without one, the station voice reads the line.',
      contactEmail: 'Contact email',
      introAudio: 'Intro audio',
      introAudioHint: 'A file in public/sounds/. Leave empty for the animated signal.'
    },
    players: { solo: 'Solo only', group: 'Group only', both: 'Solo or group' } as Record<string, string>,
    turkishSupport: {
      unset: 'Not set',
      dub: 'Turkish dub',
      subtitles: 'Turkish subtitles',
      none: 'No Turkish'
    } as Record<string, string>,
    rawg: {
      title: 'Fill from RAWG',
      placeholder: 'Game name',
      search: 'Search RAWG',
      use: 'Use',
      needKey: 'Add a RAWG API key under Setup to search.',
      failed: "RAWG didn't answer. Check the key under Setup.",
      none: 'RAWG found nothing for that name.',
      filled: 'Filled in from RAWG. Check the fields, then save.'
    },
    steamFill: {
      button: 'Fill Steam covers',
      working: (done: number, total: number) => `Checking Steam ${done}/${total}…`,
      summary: (filled: number, notOnSteam: number, failed: number, skipped: number) =>
        [
          `${filled} filled`,
          `${notOnSteam} not on Steam`,
          `${failed} failed`,
          skipped ? `${skipped} skipped (no RAWG slug)` : ''
        ]
          .filter(Boolean)
          .join(', ') + '.',
      saved: (n: number) => (n === 1 ? 'Steam cover added to 1 game.' : `Steam covers added to ${n} games.`)
    },
    steamCover: 'Use Steam cover',
    coverMissing: 'No cover loads from these addresses yet.',
    reports: {
      lead: 'Posts members have reported. Hiding a post takes it off the forum; moderators can still see it and show it again.',
      empty: 'No open reports.',
      count: (n: number) => (n === 1 ? '1 report' : `${n} reports`),
      hide: 'Hide post',
      keep: 'Keep post, close reports',
      close: 'Close reports',
      hidden: 'Post hidden and reports closed.',
      dismissed: 'Reports closed.'
    },
    applications: {
      lead: 'Members who want to teach in the Academy. Approving makes a member an instructor; moderators and admins keep their role.',
      empty: 'No applications waiting.',
      pendingTitle: 'Waiting',
      historyTitle: 'Recent decisions',
      historyEmpty: 'No decisions yet.',
      field: 'Field',
      link: 'Portfolio',
      sent: (when: string) => `Sent ${when}`,
      decided: (when: string) => `Decided ${when}`,
      approve: 'Approve',
      reject: 'Reject',
      confirmReject: 'Reject application',
      cancel: 'Cancel',
      noteLabel: (name: string) => `Reason for rejecting ${name} (optional)`,
      noteHint: 'The applicant sees this note.',
      approved: 'Application approved.',
      rejected: 'Application rejected.',
      status: { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected' } as Record<string, string>
    },
    academy: {
      lead: 'Courses, lessons and quiz questions. Admins edit every course; an instructor edits their own. Changes reach visitors as soon as you save.',
      demoNote: 'Demo mode: edits stay in this browser. Sign in as an admin or an instructor to edit.',
      noAccess: 'Only admins and instructors can edit courses. Sign in with one of those accounts.',
      coursesTitle: 'Courses',
      newCourse: 'New course',
      empty: 'No courses yet. Start with “New course”.',
      status: { published: 'Published', draft: 'Draft' },
      by: (name: string) => `by ${name}`,
      lessonCount: (n: number) => (n === 1 ? '1 lesson' : `${n} lessons`),
      minutes: (n: number) => `${n} min`,
      course: {
        newTitle: 'New course',
        slug: 'Address',
        slugHint: 'Lowercase letters, numbers and hyphens. It becomes the link: #/academy/course/<address>.',
        title: 'Title',
        summary: 'Summary',
        level: 'Level',
        position: 'Order',
        positionHint: 'Lower numbers come first in the catalogue.',
        save: 'Save course',
        publish: 'Publish',
        unpublish: 'Unpublish',
        publishHint: 'Drafts are visible only to you and the admins. Publishing also saves your edits.',
        deleteConfirm: 'Delete this course with all its lessons, quizzes and progress?',
        saved: 'Course saved.',
        published: 'Course published.',
        unpublished: 'Course is a draft again.',
        deleted: 'Course deleted.'
      },
      lessons: {
        title: 'Lessons',
        add: 'New lesson',
        empty: 'No lessons yet.',
        saveFirst: 'Save the course first, then add lessons to it.',
        quiz: 'Quiz',
        reordered: 'Order saved.'
      },
      lesson: {
        newTitle: 'New lesson',
        back: 'Back to the course',
        title: 'Title',
        minutes: 'Minutes',
        minutesHint: 'Reading and practice time, 1 to 600.',
        body: 'Lesson text',
        editingLanguage: 'Text language',
        bodyHint: 'A blank line starts a new paragraph. A line starting with “- ” is a list item. A line alone like ![description](address) is an image.',
        addImage: 'Add image',
        uploading: 'Uploading…',
        imageAdded: 'Image added where the cursor was. Save the lesson to keep it.',
        imageHint: 'Images are stored on the site. If an upload fails, paste an image address yourself on its own line: ![description](https://…).',
        preview: 'Preview',
        previewEmpty: 'Nothing to preview yet.',
        save: 'Save lesson',
        saved: 'Lesson saved.',
        deleteConfirm: 'Delete this lesson and its quiz?',
        deleted: 'Lesson deleted.',
        loading: 'Loading the lesson…'
      },
      quiz: {
        title: 'Quiz',
        intro: (percent: number) =>
          `No questions means no quiz: learners finish the lesson by marking it read. With questions, learners need ${percent}% right to pass. The answers are never sent to learners.`,
        add: 'Add question',
        question: (n: number) => `Question ${n}`,
        prompt: 'Question text',
        option: (n: number) => `Option ${n}`,
        correct: 'Correct answer',
        correctFor: (q: number, n: number) => `Question ${q}: option ${n} is the correct answer`,
        optionField: (q: number, n: number, lang: string) => `Question ${q}, option ${n} (${lang})`,
        addOption: 'Add option',
        removeOption: (q: number, n: number) => `Remove option ${n} of question ${q}`,
        remove: (q: number) => `Remove question ${q}`,
        moveUp: (q: number) => `Move question ${q} up`,
        moveDown: (q: number) => `Move question ${q} down`
      },
      discard: {
        question: 'You have unsaved changes. Leave without saving?',
        yes: 'Discard changes',
        no: 'Keep editing'
      },
      problems: {
        slug: (min: number, max: number) =>
          `The address needs ${min} to ${max} characters: lowercase letters, numbers and single hyphens (like home-studio-voice).`,
        title: (lang: string, min: number, max: number) => `The ${lang} title needs ${min} to ${max} characters.`,
        summary: (lang: string, max: number) => `The ${lang} summary can have at most ${max} characters.`,
        level: 'Pick a level.',
        position: (max: number) => `Order is a whole number from 0 to ${max}.`,
        body: (lang: string, max: number) => `The ${lang} lesson text can have at most ${max} characters.`,
        minutes: (min: number, max: number) => `Minutes is a whole number from ${min} to ${max}.`,
        questions: (max: number) => `A lesson can have at most ${max} questions.`,
        prompt: (n: number, lang: string, min: number, max: number) => `Question ${n}: the ${lang} text needs ${min} to ${max} characters.`,
        optionsCount: (n: number, min: number, max: number) => `Question ${n} needs ${min} to ${max} options.`,
        optionEmpty: (n: number) => `Question ${n}: fill in every option in both languages.`,
        optionLong: (n: number, max: number) => `Question ${n}: an option can have at most ${max} characters.`,
        correct: (n: number) => `Question ${n}: choose the correct option.`
      }
    },
    members: {
      lead: 'Everyone who has signed in. Roles decide who can moderate and who can edit the site.',
      search: 'Name or username',
      role: (name: string) => `Role for ${name}`,
      roles: { member: 'Member', instructor: 'Instructor', moderator: 'Moderator', admin: 'Admin' } as Record<string, string>,
      you: 'you',
      selfHint: 'Ask another admin to change your own role.',
      changed: 'Role changed.',
      rolesHelp:
        'Moderators hide posts and threads, pin threads and handle reports. Admins also edit the site and assign roles. Instructors get a badge (courses come later).'
    },
    log: {
      lead: 'Every admin and moderator action, newest first. Nobody can edit or delete this list.',
      empty: 'Nothing logged yet.',
      system: 'System',
      contentSave: (file: string, a: number, c: number, r: number) => {
        const parts = [a ? `${a} added` : '', c ? `${c} changed` : '', r ? `${r} removed` : ''].filter(Boolean)
        return `${file}: ${parts.length ? parts.join(', ') : 'saved'}`
      },
      contentFirst: (file: string, n: number | null) =>
        `${file}: first save on the server${n === null ? '' : n === 1 ? ' (1 item)' : ` (${n} items)`}`,
      role: (who: string, from: string, to: string) => `${who}: ${from} → ${to}`,
      reportsClose: (thread: string, n: number, hidden: boolean) =>
        `${n === 1 ? '1 report' : `${n} reports`} closed in “${thread}”${hidden ? ', post hidden' : ''}`,
      actions: {
        'thread.pin': (x: string) => `Pinned “${x}”`,
        'thread.unpin': (x: string) => `Unpinned “${x}”`,
        'thread.hide': (x: string) => `Hid the thread “${x}”`,
        'thread.unhide': (x: string) => `Showed the thread “${x}” again`,
        'thread.delete': (x: string) => `Deleted the thread “${x}”`,
        'post.hide': (x: string) => `Hid a post in “${x}”`,
        'post.unhide': (x: string) => `Showed a post in “${x}” again`,
        'post.delete': (x: string) => `Deleted a post in “${x}”`,
        'application.approve': (x: string) => `Approved ${x} as an instructor`,
        'application.reject': (x: string) => `Rejected the instructor application of ${x}`
      } as Record<string, (target: string) => string>
    },
    setup: {
      howTo: 'How to set it up',
      server: {
        title: 'Server (Supabase)',
        status: 'Status',
        connected: 'Connected',
        missing: 'Not connected',
        project: 'Project',
        modes: {
          live: 'Content and the forum live in Supabase. Saves are on the site at once; the files in public/content/ are the fallback.',
          local: 'Without Supabase, the forum is a demo in this browser and saves go to public/content/ on this computer.',
          static: 'Without Supabase, this built site can only show content. The forum is a demo in each visitor’s browser.'
        } as Record<'live' | 'local' | 'static', string>,
        steps: [
          'Create a free project at supabase.com.',
          'SQL Editor → New query: paste supabase/schema.sql from the repository and run it.',
          'Project Settings → API: copy the Project URL and the publishable key.',
          'Put them in .env as VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, then restart npm run dev. On GitHub, add them as repository variables.'
        ]
      },
      discord: {
        title: 'Sign in with Discord',
        body: 'Members sign in with their Discord account; Supabase handles the exchange with Discord and holds the client secret.',
        callback: 'Discord Developer Portal → OAuth2 → Redirects: add this address',
        siteUrl: 'Supabase → Authentication → URL Configuration → Redirect URLs: add this (this site’s address, ** included)',
        needServer: 'Connect Supabase first; the addresses to register appear here then.',
        steps: [
          'Discord Developer Portal: New Application, then OAuth2. Add the Discord redirect address shown above and copy the Client ID and Client Secret.',
          'Supabase → Authentication → Sign In / Providers → Discord: turn it on, paste the Client ID and Client Secret, save.',
          'Supabase → Authentication → URL Configuration: set Site URL to your GitHub Pages address. Under Redirect URLs add http://localhost:5173/** and your GitHub Pages address followed by /**.',
          'Sign in on the site once, then make yourself admin with the SQL line shown on this page when you are signed in without a role.'
        ]
      },
      rawg: {
        title: 'RAWG',
        body: 'Used to search for games and fill in covers, years and genres. The key stays in this browser.',
        key: 'API key',
        getKey: 'Get a free key',
        test: 'Save and test',
        ok: 'The key works.',
        failed: 'RAWG refused the key.'
      },
      backup: {
        title: 'Backup',
        body: 'Download the content as it is on the site now. Put the files in public/content/ and commit them to keep the repository in step.'
      }
    }
  },

  profile: {
    title: 'My profile',
    open: 'My profile',
    lead: 'Your level, today’s goals and how to earn more XP.',
    signedOutTitle: 'Sign in to see your profile',
    signedOutBody: 'XP, levels and daily goals belong to your account.',
    settings: 'Settings and account',
    settingsNote: 'Language, sound and deleting your account are in the crew panel.',
    recentTitle: 'Latest earnings',
    howTitle: 'How to earn XP',
    how: {
      lesson: 'Finish a lesson in the Academy.',
      quiz: 'Pass a lesson’s quiz for the first time.',
      course: 'Finish every lesson of a course.',
      thread: 'Open a thread in the forum.',
      reply: 'Reply in the forum.',
      trivia: 'Play a trivia round. Once a day.',
      daily: 'Come back while signed in. Once a day.',
      streak: 'Visit seven days in a row. Again at 14, 21 and so on.',
      wizard: 'Finish the game wizard. Once a day.',
      check: 'Run the recording check. Once a day.',
      profile: 'Pick a profile background. Once.'
    } as Record<XpKind, string>,
    forumCap: (n: number) => `Threads and replies together give at most ${n} XP a day.`,
    ownCourse: 'You get no points for lessons of your own course.'
  },

  quests: {
    title: 'Today’s goals',
    progress: (done: number, total: number) => `${done} of ${total} done`,
    allDone: 'All done for today',
    done: 'Done',
    todo: 'Not yet',
    items: {
      daily: { title: 'Daily visit', hint: 'Counted when you open the site while signed in.' },
      trivia: { title: 'Play trivia', hint: 'One round is enough.' },
      wizard: { title: 'Use the game wizard', hint: 'Answer the questions and get your picks.' },
      check: { title: 'Run the recording check', hint: 'Check a recording in the Academy.' },
      reply: { title: 'Reply in the forum', hint: 'Help someone or join a thread.' },
      lesson: { title: 'Finish a lesson', hint: 'Any lesson in the Academy.' }
    } as Record<QuestId, { title: string; hint: string }>,
    streakTitle: 'Streak',
    streakDays: (n: number): string => (n === 1 ? 'day in a row' : 'days in a row'),
    streakNext: (days: number, xp: number) =>
      days === 1 ? `Come back tomorrow: +${xp} XP.` : `${days} more days in a row for +${xp} XP.`,
    streakNone: (xp: number) => `Visit seven days in a row for +${xp} XP.`,
    weekLabel: 'The last seven days',
    streakToast: (days: number, xp: number) => `${days} days in a row! +${xp} XP`
  }
}

export type Messages = typeof en
