import { describe, expect, it } from 'vitest'

import type { Content, Game } from '../../content/types'
import { en } from '../../i18n/en'
import { tr } from '../../i18n/tr'
import { type AudioMetrics, type FindingId, formatDb as audioFormatDb } from '../academy/audio'
import { SEED_COURSES, SEED_LESSONS } from '../academy/seed'
import type { Mark } from '../library/types'
import type { LastCheck } from '../member/lastCheck'
import { type MemberSnapshot, courseProgress } from '../member/snapshot'
import { EMPTY_PREFS } from '../member/wizardPrefs'
import { type BrainContext, answer, buildKnowledge, detectIntent } from './brain'
import { formatDb } from './personal'

const game = (id: string, name: string, moods: Game['moods']): Game => ({
  id, name, genres: ['RPG'], platforms: ['pc'], moods, difficulty: 2, session: 'medium', players: 'solo', why: { en: `${name} why`, tr: `${name} neden` }
})
const games = [game('g1', 'Alpha', ['story']), game('g2', 'Beta', ['action']), game('g3', 'Gamma', ['horror'])]

const content = {
  site: { contactEmail: 'crew@example.com', crewName: 'Crew' },
  faq: [],
  services: [],
  crew: [],
  works: [],
  games
} as unknown as Content

const metrics: AudioMetrics = {
  durationSec: 12.34, channels: 1, sampleRate: 48000, peakDb: -3.2, rmsDb: -19.5, clippedRatio: 0, clippedSamples: 0,
  longestClipRun: 0, silenceRatio: 0.1, noiseFloorDb: -45, dcOffset: 0
}
const NOW = new Date('2026-12-01T12:00:00Z')
const check = (ids: FindingId[], at = '2026-11-30T12:00:00Z'): LastCheck => ({
  at,
  metrics,
  findings: ids.map((id) => ({ id, level: id === 'ok' ? 'ok' : 'warn' }))
})

const c0 = SEED_COURSES[0]
const course = (done: string[]) =>
  courseProgress({ id: c0.id, slug: c0.slug, title: c0.title, level: c0.level, lessons: SEED_LESSONS.filter((l) => l.courseId === c0.id).map((l) => ({ id: l.id, title: l.title })) }, done)

const member = (patch: Partial<MemberSnapshot> = {}): MemberSnapshot => ({
  id: 'u1', name: 'Ada', role: 'member', xp: 120, level: 4, rank: 'E', academyReady: true, courses: [course([])], triviaBest: 0,
  check: null, wizard: null, marks: [], ...patch
})

const ctxFor = (locale: 'tr' | 'en', m: MemberSnapshot | null): BrainContext => {
  const t = locale === 'tr' ? tr : en
  return { content, knowledge: buildKnowledge(content, locale, t), locale, t, member: m }
}

describe('intent detection', () => {
  const cases: Array<[string, string | null]> = [
    // New personal intents
    ['ses kaydım nasıl olmuş', 'recording'],
    ['Kaydım nasıl?', 'recording'],
    ['sesim nasıl', 'recording'],
    ['kaydımı dinle', 'recording'],
    ['how was my recording', 'recording'],
    ['listen to my recording', 'recording'],
    ['seviyem ne', 'myprogress'],
    ['ne öğrenmeliyim', 'myprogress'],
    ['hangi dersi almalıyım', 'myprogress'],
    ['bana ders öner', 'myprogress'],
    ['what should I learn', 'myprogress'],
    ['bana oyun öner', 'mygames'],
    ['what should I play', 'mygames'],
    ['oynamak istediklerim neler', 'mylists'],
    ['listemde ne var', 'mylists'],
    ['hangi dersleri aldım', 'mylists'],
    // Words the old intents claimed wrongly (review item R14): "yapay zeka" and "insan" inside a sentence
    ['yapay zeka kullanıyor musunuz', null],
    ['yapay zeka sesim nasıl olmuş', 'recording'],
    ['insan sesi kaydım nasıl', 'recording'],
    ['insan kaynakları var mı', null],
    // Old behaviour that must stay
    ['yapay zeka mısın', 'bot'],
    ['sen yapay zeka mısın', 'bot'],
    ['insan mısın', 'bot'],
    ['are you a human', 'bot'],
    ['are you a bot', 'bot'],
    ['bir insanla konuşmak istiyorum', 'human'],
    ['talk to a human', 'human'],
    ['yetkili biriyle görüşmek istiyorum', 'human'],
    ['iletişim bilgileri', 'human'],
    ['hangi oyunlar var', 'games'],
    ['what games do you have', 'games'],
    ['trivia oynayalım', 'trivia'],
    ['quiz', 'trivia'],
    ['merhaba', 'greeting'],
    ['teşekkürler', 'thanks'],
    ['ekibiniz kimlerden oluşuyor', 'crew'],
    ['sen kimsin', 'identity'],
    ['nasılsın', 'howareyou'],
    ['forum', 'forum']
  ]
  for (const [q, intent] of cases) {
    it(`${q} -> ${intent ?? 'none'}`, () => expect(detectIntent(q)).toBe(intent))
  }
})

describe('recording answer', () => {
  it('says it cannot hear the audio, then reads the numbers and findings (Turkish)', () => {
    const r = answer('Ses kaydım nasıl olmuş?', ctxFor('tr', member({ check: check(['noise-high', 'hot-peak']) })), )
    expect(r.intent).toBe('recording')
    expect(r.personal).toBe(true)
    expect(r.text.split('\n')[0]).toBe('Sesi dinleyemem, ama son kayıt kontrolünün teknik ölçümlerine bakabilirim.')
    expect(r.text).toContain('12,3 sn')
    expect(r.text).toContain('mono')
    expect(r.text).toContain('kırpılma %0.')
    expect(r.text).toContain('tepe -3,2 dBFS')
    expect(r.text).toContain('taban gürültüsü -45,0 dBFS')
    expect(r.text).toContain(tr.academy.check.findings['noise-high'].title)
    expect(r.text).toContain(tr.academy.check.findings['hot-peak'].title)
    expect(r.text).toContain('Oyunculuk')
    // A lesson for the noise finding, then the check page.
    expect(r.links?.map((l) => l.to)).toEqual(['/academy/lesson/lesson-room', '/academy/lesson/lesson-gain', '/academy/check'])
    expect(r.text).not.toContain('günlük') // not stale
  })

  it('says all is fine when only "ok" was found', () => {
    const r = answer('how was my recording', ctxFor('en', member({ check: check(['ok']) })))
    expect(r.text).toContain(en.evaMember.recording.fine)
    expect(r.text.split('\n')[0]).toBe(en.evaMember.recording.intro)
  })

  it('points to the check, and says the file stays in the browser, when there is none', () => {
    const r = answer('kaydım nasıl', ctxFor('tr', member()))
    expect(r.text).toContain('Dosya tarayıcından çıkmaz.')
    expect(r.links?.[0].to).toBe('/academy/check')
  })

  it('calls an old check old', () => {
    const r = answer('sesim nasıl', ctxFor('tr', member({ check: check(['ok'], '2026-11-01T12:00:00Z') })))
    expect(r.text).toMatch(/\d+ günlük/)
    // `now` is the real clock in answer(); a month-old check is old whatever today is.
    expect(NOW.getTime()).toBeGreaterThan(0)
  })

  it('asks a signed-out visitor to sign in', () => {
    const r = answer('ses kaydım nasıl olmuş', ctxFor('tr', null))
    expect(r.text).toBe(tr.evaMember.signIn)
    expect(r.links).toBeUndefined()
  })
})

describe('progress, games and lists', () => {
  it('shows level, rank, the next lesson and course suggestions', () => {
    const m = member({ courses: [course(['lesson-room'])] })
    const r = answer('bana ders öner', ctxFor('tr', m))
    expect(r.text).toContain('Seviyen 4')
    expect(r.text).toContain(tr.xp.ranks.E)
    expect(r.text).toContain('Sıradaki dersin')
    expect(r.links?.[0].to).toMatch(/^\/academy\/lesson\//)
  })

  it('says progress is not read yet when the Academy has not answered', () => {
    const r = answer('seviyem ne', ctxFor('tr', member({ academyReady: false, courses: [] })))
    expect(r.text).toContain('Seviyen 4')
    expect(r.text).toContain(tr.evaMember.progress.academyLoading)
  })

  it('gives personal games with buttons, skipping played and not-interested ones', () => {
    const marks: Mark[] = [
      { kind: 'game', id: 'g1', status: 'played', at: '2026-12-01T00:00:00Z' },
      { kind: 'game', id: 'g2', status: 'not_interested', at: '2026-12-01T00:00:00Z' }
    ]
    const r = answer('bana oyun öner', ctxFor('tr', member({ marks })))
    expect(r.games?.map((g) => g.id)).toEqual(['g3'])
    expect(r.text).toContain(tr.evaMember.games.tryWizard)
  })

  it('"hangi oyunlar var" is personal with wizard answers and as before without', () => {
    const plain = answer('hangi oyunlar var', ctxFor('tr', member()))
    expect(plain.personal).toBeUndefined()
    expect(plain.text).toContain(tr.eva.gamesIntro)
    const personal = answer('hangi oyunlar var', ctxFor('tr', member({ wizard: { ...EMPTY_PREFS, moods: ['horror'] } })))
    expect(personal.personal).toBe(true)
    expect(personal.games?.[0].id).toBe('g3')
    expect(answer('hangi oyunlar var', ctxFor('tr', null)).text).toContain(tr.eva.gamesIntro)
  })

  it('lists wanted games, played games, interested courses and started courses', () => {
    const marks: Mark[] = [
      { kind: 'game', id: 'g1', status: 'want', at: '2026-12-01T00:00:00Z' },
      { kind: 'game', id: 'g3', status: 'played', at: '2026-12-01T00:00:00Z' },
      { kind: 'course', id: c0.id, status: 'interested', at: '2026-12-01T00:00:00Z' }
    ]
    const r = answer('listemde ne var', ctxFor('tr', member({ marks, courses: [course(['lesson-room'])] })))
    expect(r.text).toContain('• Alpha')
    expect(r.text).toContain('• Gamma')
    expect(r.text).toContain(tr.evaMember.lists.interested)
    expect(r.text).toContain(`(${tr.evaMember.lists.progress(1, 4)})`)
    const empty = answer('oynamak istediklerim neler', ctxFor('en', member()))
    expect(empty.text).toBe(en.evaMember.lists.empty)
  })
})

describe('formatDb copy', () => {
  it('prints exactly what the Academy check prints', () => {
    for (const locale of ['tr', 'en']) {
      for (const db of [-120, -119.99, -119.9, -60.04, -19.5, -3.2, 0, 1.25]) expect(formatDb(db, locale)).toBe(audioFormatDb(db, locale))
    }
  })
})
