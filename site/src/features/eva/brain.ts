import { type Content, pick } from '../../content/types'
import type { Messages } from '../../i18n/en'
import type { MemberSnapshot } from '../member/snapshot'
import { type PersonalIntent, personalGames, personalReply } from './personal'
import type { SemanticScorer } from './semantic'
import { synonymsOf } from './synonyms'
import { fold, likeness, sameWord, stems } from './text'

// E.V.A's quick answers. No network, no model: the question is matched
// against what the site already knows (the crew's FAQ, services, crew, works,
// games) and the best entry is returned as it was written. A few everyday
// intents (hello, thanks, "talk to a person") are recognised first.
//
// answerHybrid() adds the smart search (semantic.ts) on top: when the visitor's
// words differ from ours, meaning still finds the entry.
//
// The same search also feeds the language model (see llm.ts), so the model
// answers from the site's own content instead of making things up.

export interface ReplyLink {
  label: string
  /** In-app route, e.g. "/wizard". */
  to?: string
  /** External address or mailto:. */
  href?: string
}

export type ReplySource = 'intent' | 'faq' | 'knowledge' | 'fallback' | 'model' | 'ai'

export interface Reply {
  text: string
  links?: ReplyLink[]
  /** Follow-up questions shown as chips. */
  suggestions?: string[]
  source: ReplySource
  /** The knowledge entry that answered (e.g. faq:privacy), when one did; only used for the analytics. */
  entry?: string
  /** Which intent answered, when one did. */
  intent?: string
  /** A sure match to something the crew wrote (an intent or an FAQ entry); the language model is not needed. */
  confident?: boolean
  /** Offer to write to a person. */
  handoff?: boolean
  /** The answer is about the signed-in member (their check, progress or lists); it is built in the browser and never goes to the language model. */
  personal?: boolean
  /** Games the answer names; the chat shows "want / played / not interested" buttons under each. */
  games?: Array<{ id: string; name: string }>
}

export type DocKind = 'faq' | 'service' | 'crew' | 'work' | 'game'

/** One thing E.V.A knows, in the visitor's language. */
export interface Doc {
  id: string
  kind: DocKind
  /** Short title; also used as a follow-up question for FAQ entries. */
  title: string
  /** The answer as E.V.A says it. */
  answer: string
  /** Other ways people ask it (FAQ entries only), in the visitor's language; helps the smart search. */
  keywords?: string
  link?: ReplyLink
  /** Weighted word stems: title and keywords count more than the body. */
  fields: Array<{ stems: string[]; weight: number }>
}

export interface Knowledge {
  docs: Doc[]
  /** How rare each stem is: rare words decide a match, common ones barely count. */
  idf: (stem: string) => number
}

/** A button for an FAQ link, named after the page it opens when it's one we know. */
function linkFor(route: string | undefined, t: Messages): ReplyLink | undefined {
  if (!route) return undefined
  if (!route.startsWith('/')) return { label: t.eva.open, href: route }
  const e = t.eva
  const known: Record<string, string> = { '/wizard': e.openWizard, '/forum': e.openForum, '/trivia': e.openTrivia, '/works': e.seeWorks }
  const section = '/' + (route.split('/')[1] ?? '')
  return { label: known[route] ?? known[section] ?? e.open, to: route }
}

/** Builds the searchable knowledge base from the site's content. */
export function buildKnowledge(content: Content, locale: string, t: Messages): Knowledge {
  const e = t.eva
  const docs: Doc[] = []
  const add = (doc: Omit<Doc, 'fields'>, parts: Array<[string, number]>) =>
    docs.push({ ...doc, fields: parts.map(([text, weight]) => ({ stems: stems(text), weight })) })

  for (const f of content.faq ?? []) {
    const q = pick(f.question, locale)
    // Keywords in both languages help when someone mixes them.
    const keywords = [f.keywords?.en, f.keywords?.tr].filter(Boolean).join(' ')
    add({ id: `faq:${f.id}`, kind: 'faq', title: q, answer: pick(f.answer, locale), keywords: pick(f.keywords, locale), link: linkFor(f.link, t) }, [
      [q, 3],
      [keywords, 2],
      [pick(f.answer, locale), 0.6]
    ])
  }

  for (const s of content.services) {
    const name = pick(s.name, locale)
    add({ id: `service:${s.id}`, kind: 'service', title: name, answer: `${name}: ${pick(s.description, locale)}` }, [
      [`${name} ${s.name.en}`, 2.5],
      [pick(s.description, locale), 1]
    ])
  }

  for (const c of content.crew) {
    const role = pick(c.role, locale)
    const fields = pick(c.fields, locale)
    add({ id: `crew:${c.id}`, kind: 'crew', title: `${c.name}, ${role}`, answer: e.crewLine(c.name, role, fields) }, [
      [`${c.name} ${role}`, 2],
      [`${fields} ${pick(c.voice, locale)}`, 1]
    ])
  }

  for (const w of content.works) {
    const title = pick(w.title, locale)
    const description = pick(w.description, locale)
    add(
      {
        id: `work:${w.id}`,
        kind: 'work',
        title,
        answer: [`${title}: ${pick(w.credit, locale)}.`, description].filter(Boolean).join(' '),
        link: { label: e.seeWorks, to: '/works' }
      },
      [
        [title, 2.5],
        [`${pick(w.credit, locale)} ${t.works.categories[w.category] ?? ''}`, 1.2],
        [description, 0.6]
      ]
    )
  }

  for (const g of content.games) {
    add(
      {
        id: `game:${g.id}`,
        kind: 'game',
        title: g.name,
        answer: `${g.name}${g.year ? ` (${g.year})` : ''}: ${pick(g.why, locale)}`,
        link: { label: e.openWizard, to: '/wizard' }
      },
      [
        [g.name, 2.5],
        [g.genres.join(' '), 0.8],
        [pick(g.why, locale), 0.5]
      ]
    )
  }

  const df = new Map<string, number>()
  for (const d of docs) {
    for (const s of new Set(d.fields.flatMap((f) => f.stems))) df.set(s, (df.get(s) ?? 0) + 1)
  }
  const n = docs.length
  // Questions repeat the same words, and each lookup walks the whole vocabulary.
  const cache = new Map<string, number>()
  const idf = (stem: string) => {
    const known = cache.get(stem)
    if (known !== undefined) return known
    let count = 0
    for (const [s, c] of df) if (sameWord(s, stem)) count += c
    const value = Math.log(1 + n / (1 + count))
    cache.set(stem, value)
    return value
  }
  return { docs, idf }
}

const CONFIDENT = 0.55
const MAYBE = 0.3

export interface Hit {
  doc: Doc
  score: number
  /** 0–1: how much of the question this entry covers. */
  confidence: number
}

/** The entries that best match a question, best first. */
export function search(knowledge: Knowledge, question: string, limit = 4): Hit[] {
  const q = [...new Set(stems(question))]
  if (q.length === 0) return []
  // Each question word may also be read as a synonym, which counts less than the word itself (and less than a prefix match), so the crew's own wording wins.
  const variants = q.map((s) => [[s, 1] as const, ...synonymsOf(s).map((x) => [x, 0.6] as const)])
  const weights = q.map((s) => knowledge.idf(s))
  const total = weights.reduce((a, b) => a + b, 0)

  const hits: Hit[] = []
  for (const doc of knowledge.docs) {
    let score = 0
    let covered = 0
    q.forEach((_, i) => {
      let best = 0
      for (const field of doc.fields) {
        for (const d of field.stems) {
          for (const [v, factor] of variants[i]) best = Math.max(best, field.weight * factor * likeness(d, v))
        }
      }
      if (best > 0) {
        score += weights[i] * best
        // A word found only in a long description counts as partly covered.
        covered += weights[i] * Math.min(1, best)
      }
    })
    if (score > 0) hits.push({ doc, score, confidence: total ? covered / total : 0 })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}

export type Intent = 'greeting' | 'howareyou' | 'help' | 'games' | 'bot' | 'ack' | 'thanks' | 'bye' | 'identity' | 'human' | 'services' | 'crew' | 'works' | 'trivia' | 'forum' | PersonalIntent

const INTENTS: Array<[Intent, RegExp]> = [
  // Questions about the member come first: they use words ("sesim", "insan sesi", "yapay zeka") that the intents below would claim.
  ['recording', /\b(ses kayd\w*\b.*\b(nasil|dinle|degerlendir|incele)|kayd(im|imi)\b.*\b(nasil|dinle|degerlendir|incele)|sesim (nasil|iyi mi)|sesimi (dinle|degerlendir|incele)|son (kayit )?kontrol\w* (nasil|sonuc)|how (was|is|did|does) my (voice |audio )?(recording|take|voice)|listen to my (recording|voice|take)|how do i sound|check my recording)/],
  ['mylists', /\b(oynamak istediklerim|oynadiklarim|listemde|listem|aldigim ders|hangi dersleri aldim|hangi kurslari aldim|ilgilendigim kurs|isaretledigim|my (game )?(list|lists|library)|games i (want|played)|what (did i|have i) play|which (courses|lessons) (did|have) i|courses i (took|have taken))/],
  ['myprogress', /\b(seviyem|rutbem|kac xp|xp im|ne ogrenmeliyim|neyi ogrenmeliyim|hangi dersi|hangi kursu|ders oner|kurs oner|bana ders|bana kurs|siradaki dersim|ilerlemem|my (level|rank|xp|progress)|what should i (learn|study)|which (course|lesson) should|(recommend|suggest)( me)? (a )?(course|lesson))/],
  ['mygames', /\b(bana (bir )?oyun|oyun oner|oyun tavsiye|ne oynasam|ne oynayayim|suggest (me )?a game|recommend (me )?a game|what should i play|game recommendation)/],
  // "are you a human?" must not reach the "talk to a human" intent below. Only a question to E.V.A about being a bot counts:
  // "yapay zeka" or "insan" elsewhere in a sentence ("yapay zeka kullanıyor musunuz", "insan sesi") is not one.
  ['bot', /\b(yapay zeka\w* (misin|musun|mi|bot|robot)\b|sen (bir )?(yapay zeka|robot)|robot|bot musun|bot mu|are you (a |an )?(bot|human|real|ai|robot|machine|person|chatbot)|is this a (bot|human|person)|insan misin|gercek misin|gercek bir insan misin)/],
  ['human', /\b(insanla (konus|gorus|yaz|ilet)|insana (ulas|yaz|bagla|aktar)|bir insan\b|gercek insan|insan (ile|istiyorum|yardim|destek)|yetkili|temsilci|canli destek|operator|(talk|speak|chat) (to|with) (a )?human|human (agent|support|being|help)|agent|real person|someone real|iletisim|contact|e ?posta|e ?mail|mail adres|ulas)/],
  ['identity', /\b(sen kimsin|kimsin|adin ne|nesin sen|who are you|what are you|your name|eva kim|eva nedir)/],
  ['howareyou', /\b(nasilsin|nasil gidiyor|naber|ne haber|how are you|how are things|how s it going|what s up|whats up)/],
  ['help', /\b(ne yapabilirsin|neler yapabilirsin|neler biliyorsun|ne biliyorsun|ne is yapabilirsin|yardim|yardimci|help|what can you do|what do you know|how can you help|how does this work)/],
  ['games', /\b(hangi oyunlar|oyunlar var|oyun listesi|hangi oyunlari|what games|which games|games do you (have|know)|list of games|game list)/],
  ['thanks', /\b(tesekkur|sagol|sag ol|eyvallah|thanks|thank you|thx|cok iyi)/],
  ['bye', /\b(gorusuruz|hosca kal|bay bay|bye|goodbye|see you)/],
  ['greeting', /^(merhaba|merhabalar|selam|selamlar|slm|hey|hi|hello|heya|gunaydin|iyi gunler|iyi aksamlar|good (morning|evening|afternoon))\b/],
  ['services', /\b(hizmet|what services|which services|your services|neler yapiyor|ne yapiyorsunuz|ne is yapiyor|services|what do you (do|offer))/],
  ['crew', /\b(ekip|ekibiniz|kadro|crew|team|kimler var|who works)/],
  ['works', /\b(isleriniz|islerinizi|portfoy|portfolyo|portfolio|referans|your work|past work|projeleriniz)/],
  ['trivia', /\b(trivia|quiz|bilgi yarismasi|soru cevap)/],
  ['forum', /^(forum|forumu?)\b/],
  // Last: a short agreement ("tamam", "ok great") is not a question.
  ['ack', /^(iyiyim|iyi|tamam|tamamdir|ok|okay|okey|anladim|peki|olur|harika|super|guzel|cool|got it|alright|fine|great|good|nice)( \w+)?$/]
]

export function detectIntent(question: string): Intent | null {
  const f = fold(question)
  for (const [intent, re] of INTENTS) {
    if (!re.test(f)) continue
    return intent
  }
  return null
}

export interface BrainContext {
  content: Content
  knowledge: Knowledge
  locale: string
  t: Messages
  /** The signed-in member's data, read in the browser. Absent or null: nobody is signed in. */
  member?: MemberSnapshot | null
}

/** A quick answer. Always returns something; `source` says how sure it is. */
export function answer(question: string, ctx: BrainContext): Reply {
  const { content, knowledge } = ctx
  const name = content.eva?.name || 'E.V.A'
  const email = content.site.contactEmail
  const faqTitles = knowledge.docs.filter((d) => d.kind === 'faq').map((d) => d.title)

  const intent = detectIntent(question)
  const hits = search(knowledge, question)
  const top = hits[0]
  // A strong match beats a vague intent ("ekibe nasıl katılırım" is about joining, not the crew list).
  const strong = top && top.confidence >= CONFIDENT && top.score >= 2

  // "Merhaba, fiyatlarınız nedir?" is a question, not just a hello.
  const social = ['greeting', 'thanks', 'bye', 'ack', 'howareyou'].includes(intent ?? '')
  const matched = top && top.confidence >= MAYBE && top.score >= 1
  if (intent && !(social && matched) && !(strong && (intent === 'crew' || intent === 'services' || intent === 'works' || intent === 'forum'))) {
    return { ...intentReply(intent, ctx, name, email, faqTitles), confident: true, intent }
  }
  return matchReply(hits, ctx, email, faqTitles)
}

function intentReply(intent: Intent, ctx: BrainContext, name: string, email: string, faqTitles: string[]): Reply {
  const { content, locale, t } = ctx
  const e = t.eva
  switch (intent) {
    case 'greeting':
      return { text: e.hello, suggestions: faqTitles.slice(0, 3), source: 'intent' }
    case 'howareyou':
      return { text: e.fine, suggestions: faqTitles.slice(0, 3), source: 'intent' }
    case 'help':
      return { text: e.capabilities(name), suggestions: faqTitles.slice(0, 3), source: 'intent' }
    case 'recording':
    case 'mylists':
    case 'myprogress':
    case 'mygames':
      return personalReply(intent, ctx)
    case 'games': {
      const personal = personalGames(ctx)
      if (personal) return { ...personal, confident: true, intent, personal: true }
      const names = content.games.slice(0, 5).map((g) => `• ${g.name}`).join('\n')
      return { text: `${e.gamesIntro}\n${names}`, links: [{ label: e.openWizard, to: '/wizard' }], source: 'intent' }
    }
    case 'bot':
      return {
        text: e.botAnswer(name),
        links: email ? [{ label: e.writeEmail, href: `mailto:${email}` }] : undefined,
        source: 'intent'
      }
    case 'ack':
      return { text: e.okay, suggestions: faqTitles.slice(0, 3), source: 'intent' }
    case 'thanks':
      return { text: e.welcome, source: 'intent' }
    case 'bye':
      return { text: e.bye, source: 'intent' }
    case 'identity':
      return { text: e.identity(name), suggestions: faqTitles.slice(0, 3), source: 'intent' }
    case 'human':
      return {
        text: email ? e.contact(email) : e.contactNoEmail,
        links: email ? [{ label: e.writeEmail, href: `mailto:${email}` }] : [{ label: e.openForum, to: '/forum' }],
        source: 'intent',
        handoff: true
      }
    case 'services': {
      const list = content.services.map((s) => `• ${pick(s.name, locale)}`).join('\n')
      return { text: `${e.servicesIntro}\n${list}`, suggestions: content.services.slice(0, 3).map((s) => pick(s.name, locale)), source: 'intent' }
    }
    case 'crew': {
      const list = content.crew.map((c) => `• ${c.name}: ${pick(c.role, locale)}`).join('\n')
      return { text: `${e.crewIntro(content.site.crewName || name)}\n${list}`, source: 'intent' }
    }
    case 'works':
      return { text: e.worksIntro, links: [{ label: e.seeWorks, to: '/works' }], source: 'intent' }
    case 'trivia':
      return { text: e.triviaIntro, links: [{ label: e.openTrivia, to: '/trivia' }], source: 'intent' }
    case 'forum':
      return { text: e.forumIntro, links: [{ label: e.openForum, to: '/forum' }], source: 'intent' }
  }
}

function matchReply(hits: Hit[], ctx: BrainContext, email: string, faqTitles: string[]): Reply {
  const top = hits[0]
  if (top && top.confidence >= MAYBE && top.score >= 1) {
    const related = hits
      .slice(1)
      .filter((h) => h.confidence >= MAYBE && h.doc.kind === 'faq')
      .map((h) => h.doc.title)
    return docReply(top.doc, top.confidence >= CONFIDENT, related, ctx)
  }
  return fallbackReply(ctx, email, faqTitles)
}

function docReply(doc: Doc, sure: boolean, related: string[], ctx: BrainContext): Reply {
  const e = ctx.t.eva
  return {
    text: sure ? doc.answer : `${e.maybe}
${doc.answer}`,
    links: doc.link ? [doc.link] : undefined,
    suggestions: related.length ? related.slice(0, 2) : undefined,
    source: doc.kind === 'faq' ? 'faq' : 'knowledge',
    entry: doc.id,
    // Other matches are raw site data that word matching can misread ("audiobooks" → "Audio"); the model rephrases them.
    confident: sure && doc.kind === 'faq'
  }
}

function fallbackReply(ctx: BrainContext, email: string, faqTitles: string[]): Reply {
  const { content, locale, t } = ctx
  const e = t.eva
  const fallback = pick(content.eva?.fallback, locale) || e.fallback
  return {
    text: `${fallback}
${e.fallbackTry}`,
    links: email ? [{ label: e.writeEmail, href: `mailto:${email}` }] : undefined,
    suggestions: faqTitles.slice(0, 3),
    source: 'fallback',
    handoff: true
  }
}

/** How the word search and the meaning search are mixed. Tuned in docs/eva-semantic-results.md. */
export interface HybridOptions {
  /** Reciprocal Rank Fusion constant: the lower it is, the more the top ranks dominate. */
  k: number
  /** Weight of the meaning ranking against the word ranking (1). */
  weight: number
  /** Without a word match, the least cosine for an entry to be offered (as a guess). */
  minCos: number
  /** Without a word match, the cosine for a sure answer. */
  sureCos: number
  /** With a word match on the same entry, the least cosine for a sure answer; under it the match is a coincidence of words. */
  agreeCos: number
  /** False ignores the word search (used to measure meaning alone). */
  useWords: boolean
}

/** Intents that name a topic rather than answer a social cue; meaning may override them. */
const TOPICAL = new Set(['crew', 'services', 'works', 'forum', 'games', 'help'])

export const HYBRID: HybridOptions = { k: 10, weight: 1, minCos: 0.84, sureCos: 0.86, agreeCos: 0.78, useWords: true }

/** Fuses the word ranking and the meaning ranking (weighted Reciprocal Rank Fusion). Best entry first. */
export function fuse(knowledge: Knowledge, question: string, cos: number[], options: HybridOptions) {
  const { k, weight } = options
  const lowest = Math.min(options.minCos, options.agreeCos)
  // Both rankings only list entries that count as evidence.
  const words = new Map<Doc, Hit>()
  if (options.useWords) {
    for (const h of search(knowledge, question, knowledge.docs.length)) {
      if (h.confidence >= MAYBE && h.score >= 1) words.set(h.doc, h)
    }
  }
  const meaning = knowledge.docs
    .map((doc, i) => ({ doc, cos: cos[i] ?? 0 }))
    .filter((x) => x.cos >= lowest)
    .sort((a, b) => b.cos - a.cos)
  const fused = new Map<Doc, number>()
  let rank = 0
  for (const doc of words.keys()) fused.set(doc, 1 / (k + ++rank))
  rank = 0
  for (const x of meaning) fused.set(x.doc, (fused.get(x.doc) ?? 0) + weight / (k + ++rank))
  const order = [...fused.entries()].sort((a, b) => b[1] - a[1]).map(([doc]) => doc)
  return { order, words }
}

/**
 * Like answer(), but meaning also counts. Intents still go first, and a sure
 * FAQ match by words stays sure. Otherwise the word ranking and the meaning
 * ranking are fused, and the cosine of the winner says how sure to be:
 * a word-only guess with no support from meaning becomes "I don't know",
 * which is what stops "can you recommend a restaurant" from offering a game.
 */
export async function answerHybrid(question: string, ctx: BrainContext, semantic: SemanticScorer | null, options: HybridOptions = HYBRID): Promise<Reply> {
  const base = answer(question, ctx)
  // Topic intents ("ekip", "hizmetler") fire on a single word; meaning may know better
  // ("ekibinizde çalışmak istiyorum" is about joining, not the crew list).
  const topical = base.source === 'intent' && TOPICAL.has(base.intent ?? '')
  if (!semantic || (base.source === 'intent' && !topical) || (options.useWords && base.confident && !topical)) return base

  const { content, knowledge } = ctx
  const email = content.site.contactEmail
  const faqTitles = knowledge.docs.filter((d) => d.kind === 'faq').map((d) => d.title)
  const cos = await semantic(question)
  const { order, words } = fuse(knowledge, question, cos, options)

  const top = order[0]
  if (topical) {
    // Only a clearly closer FAQ entry overrides the intent.
    const tc = top ? (cos[knowledge.docs.indexOf(top)] ?? 0) : 0
    return top && top.kind === 'faq' && tc >= options.sureCos ? docReply(top, true, [], ctx) : base
  }
  if (!top) return fallbackReply(ctx, email, faqTitles)
  const c = cos[knowledge.docs.indexOf(top)] ?? 0
  const hit = words.get(top)
  // A word match that meaning does not support is a coincidence of words.
  // (Treating half-covering word matches as weak evidence fixed "seçim ne olur" but turned
  // four right guesses into "I don't know"; measured and rejected, see eva-semantic-results.md.)
  if (c < (hit ? options.agreeCos : options.minCos)) return fallbackReply(ctx, email, faqTitles)
  // Words that only half-cover the question need meaning to be clearly behind them for a sure answer.
  const sure = c >= options.sureCos || (!!hit && hit.confidence >= CONFIDENT)
  const related = order
    .slice(1)
    .filter((d) => d.kind === 'faq')
    .map((d) => d.title)
  return docReply(top, sure, related, ctx)
}
