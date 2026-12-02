import { describe, expect, it } from 'vitest'
import {
  APPLICATION_LIMITS as L,
  EDIT_LIMITS as E,
  type CourseInput,
  type LessonInput,
  type QuestionInput,
  checkApplication,
  checkCourse,
  checkLesson,
  checkQuestion,
  coverSrc,
  isHttpsLink,
  isValidCover
} from './types'

const FIELD = 'Voice acting'
const PITCH = 'p'.repeat(L.pitchMin)

describe('isHttpsLink', () => {
  it('accepts https addresses', () => {
    expect(isHttpsLink('https://example.com')).toBe(true)
    expect(isHttpsLink('https://example.com/a/b?x=1#y')).toBe(true)
  })
  it('rejects everything else', () => {
    expect(isHttpsLink('http://example.com')).toBe(false)
    expect(isHttpsLink('javascript:alert(1)')).toBe(false)
    expect(isHttpsLink('https://exa mple.com')).toBe(false)
    expect(isHttpsLink(' https://example.com')).toBe(false)
    expect(isHttpsLink('')).toBe(false)
    expect(isHttpsLink('example.com')).toBe(false)
    expect(isHttpsLink('https://')).toBe(false)
  })
})

describe('checkApplication', () => {
  const ok = { field: FIELD, pitch: PITCH }

  it('accepts a valid application, with or without a link', () => {
    expect(checkApplication(ok)).toBeNull()
    expect(checkApplication({ ...ok, link: null })).toBeNull()
    expect(checkApplication({ ...ok, link: '  ' })).toBeNull()
    expect(checkApplication({ ...ok, link: 'https://example.com/me' })).toBeNull()
  })
  it('checks field length at both edges', () => {
    expect(checkApplication({ ...ok, field: 'a'.repeat(L.fieldMin - 1) })).toBe('field-short')
    expect(checkApplication({ ...ok, field: 'a'.repeat(L.fieldMin) })).toBeNull()
    expect(checkApplication({ ...ok, field: 'a'.repeat(L.fieldMax) })).toBeNull()
    expect(checkApplication({ ...ok, field: 'a'.repeat(L.fieldMax + 1) })).toBe('field-long')
  })
  it('trims before measuring', () => {
    expect(checkApplication({ ...ok, field: '   ab   ' })).toBe('field-short')
    expect(checkApplication({ ...ok, pitch: ' '.repeat(10) + 'p'.repeat(L.pitchMin - 1) })).toBe('pitch-short')
  })
  it('checks pitch length at both edges', () => {
    expect(checkApplication({ ...ok, pitch: 'p'.repeat(L.pitchMin - 1) })).toBe('pitch-short')
    expect(checkApplication({ ...ok, pitch: 'p'.repeat(L.pitchMax) })).toBeNull()
    expect(checkApplication({ ...ok, pitch: 'p'.repeat(L.pitchMax + 1) })).toBe('pitch-long')
  })
  it('rejects bad links', () => {
    expect(checkApplication({ ...ok, link: 'http://example.com' })).toBe('link-invalid')
    expect(checkApplication({ ...ok, link: 'javascript:alert(1)' })).toBe('link-invalid')
    const long = 'https://example.com/' + 'a'.repeat(L.linkMax)
    expect(checkApplication({ ...ok, link: long })).toBe('link-invalid')
  })
  it('accepts a link of exactly the maximum length', () => {
    const prefix = 'https://example.com/'
    expect(checkApplication({ ...ok, link: prefix + 'a'.repeat(L.linkMax - prefix.length) })).toBeNull()
  })
  it('reports the first problem in field, pitch, link order', () => {
    expect(checkApplication({ field: '', pitch: '', link: 'x' })).toBe('field-short')
    expect(checkApplication({ field: FIELD, pitch: '', link: 'x' })).toBe('pitch-short')
  })
})

const course: CourseInput = {
  slug: 'home-studio',
  title: { tr: 'Ev stüdyosu', en: 'Home studio' },
  summary: { tr: '', en: '' },
  level: 'beginner',
  published: false,
  position: 0
}

describe('checkCourse', () => {
  it('accepts a valid course', () => {
    expect(checkCourse(course)).toBeNull()
    expect(checkCourse({ ...course, summary: { tr: 'a'.repeat(E.summaryMax), en: 'b'.repeat(E.summaryMax) } })).toBeNull()
  })
  it('checks the slug shape and length', () => {
    for (const slug of ['ab', 'Home-Studio', 'home_studio', '-home', 'home-', 'home--studio', 'ev stüdyosu', '']) {
      expect(checkCourse({ ...course, slug }), slug).toBe('slug')
    }
    expect(checkCourse({ ...course, slug: 'a'.repeat(E.slugMax) })).toBeNull()
    expect(checkCourse({ ...course, slug: 'a'.repeat(E.slugMax + 1) })).toBe('slug')
    expect(checkCourse({ ...course, slug: 'abc' })).toBeNull()
    expect(checkCourse({ ...course, slug: 'a1-b2-c3' })).toBeNull()
  })
  it('checks both titles, trimmed', () => {
    expect(checkCourse({ ...course, title: { tr: '  ab  ', en: 'Home studio' } })).toBe('title-tr')
    expect(checkCourse({ ...course, title: { tr: 'Ev stüdyosu', en: '' } })).toBe('title-en')
    expect(checkCourse({ ...course, title: { tr: 'a'.repeat(E.titleMax + 1), en: 'Home studio' } })).toBe('title-tr')
    expect(checkCourse({ ...course, title: { tr: 'abc', en: 'a'.repeat(E.titleMax) } })).toBeNull()
  })
  it('checks summary length, level and position', () => {
    expect(checkCourse({ ...course, summary: { tr: 'a'.repeat(E.summaryMax + 1), en: '' } })).toBe('summary-tr')
    expect(checkCourse({ ...course, summary: { tr: '', en: 'a'.repeat(E.summaryMax + 1) } })).toBe('summary-en')
    expect(checkCourse({ ...course, level: 'expert' as never })).toBe('level')
    expect(checkCourse({ ...course, position: -1 })).toBe('position')
    expect(checkCourse({ ...course, position: 1.5 })).toBe('position')
    expect(checkCourse({ ...course, position: Number.NaN })).toBe('position')
    expect(checkCourse({ ...course, position: E.positionMax })).toBeNull()
    expect(checkCourse({ ...course, position: E.positionMax + 1 })).toBe('position')
  })
})

const question: QuestionInput = {
  prompt: { tr: 'Soru nedir?', en: 'What is it?' },
  options: [
    { tr: 'Bir', en: 'One' },
    { tr: 'İki', en: 'Two' }
  ],
  correct: 1
}

describe('checkQuestion', () => {
  it('accepts a valid question', () => {
    expect(checkQuestion(question)).toBeNull()
  })
  it('needs a prompt in both languages', () => {
    expect(checkQuestion({ ...question, prompt: { tr: '', en: 'What is it?' } })).toBe('prompt-tr')
    expect(checkQuestion({ ...question, prompt: { tr: 'Soru', en: 'x' } })).toBe('prompt-en')
    expect(checkQuestion({ ...question, prompt: { tr: 'a'.repeat(E.promptMax + 1), en: 'ok' } })).toBe('prompt-tr')
  })
  it('allows 2 to 6 options', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ tr: `s${i}`, en: `o${i}` }))
    expect(checkQuestion({ ...question, options: many(1), correct: 0 })).toBe('options-count')
    expect(checkQuestion({ ...question, options: many(2), correct: 0 })).toBeNull()
    expect(checkQuestion({ ...question, options: many(6), correct: 5 })).toBeNull()
    expect(checkQuestion({ ...question, options: many(7), correct: 0 })).toBe('options-count')
  })
  it('needs every option filled in both languages', () => {
    const two = { tr: 'İki', en: 'Two' }
    expect(checkQuestion({ ...question, options: [{ tr: 'Bir', en: '' }, two] })).toBe('option-empty')
    expect(checkQuestion({ ...question, options: [{ tr: '  ', en: 'One' }, two] })).toBe('option-empty')
    expect(checkQuestion({ ...question, options: [{ tr: 'a', en: 'x'.repeat(E.optionMax + 1) }, two] })).toBe('option-long')
  })
  it('needs the right option to exist', () => {
    expect(checkQuestion({ ...question, correct: 2 })).toBe('correct')
    expect(checkQuestion({ ...question, correct: -1 })).toBe('correct')
    expect(checkQuestion({ ...question, correct: 0.5 })).toBe('correct')
    expect(checkQuestion({ ...question, correct: 0 })).toBeNull()
  })
})

describe('checkLesson', () => {
  const lesson: LessonInput = {
    courseId: 'c1',
    title: { tr: 'Oda', en: 'Room' },
    body: { tr: '', en: '' },
    minutes: 5,
    quiz: []
  }
  it('accepts a lesson with no quiz and with a quiz', () => {
    expect(checkLesson(lesson)).toBeNull()
    expect(checkLesson({ ...lesson, quiz: [question] })).toBeNull()
  })
  it('checks titles, bodies and minutes', () => {
    expect(checkLesson({ ...lesson, title: { tr: 'a', en: 'Room' } })).toEqual({ code: 'title-tr' })
    expect(checkLesson({ ...lesson, title: { tr: 'Oda', en: '' } })).toEqual({ code: 'title-en' })
    expect(checkLesson({ ...lesson, body: { tr: 'a'.repeat(E.bodyMax + 1), en: '' } })).toEqual({ code: 'body-tr' })
    expect(checkLesson({ ...lesson, body: { tr: '', en: 'a'.repeat(E.bodyMax + 1) } })).toEqual({ code: 'body-en' })
    expect(checkLesson({ ...lesson, minutes: 0 })).toEqual({ code: 'minutes' })
    expect(checkLesson({ ...lesson, minutes: E.minutesMax + 1 })).toEqual({ code: 'minutes' })
    expect(checkLesson({ ...lesson, minutes: 2.5 })).toEqual({ code: 'minutes' })
    expect(checkLesson({ ...lesson, minutes: E.minutesMax })).toBeNull()
  })
  it('names the question that is wrong, counting from 0', () => {
    const bad = { ...question, correct: 9 }
    expect(checkLesson({ ...lesson, quiz: [question, bad] })).toEqual({ code: 'correct', question: 1 })
  })
  it('limits the number of questions', () => {
    const quiz = Array.from({ length: E.questionsMax + 1 }, () => question)
    expect(checkLesson({ ...lesson, quiz })).toEqual({ code: 'quiz-count' })
  })
})

describe('isValidCover', () => {
  it('accepts no cover, ready-made keys, https addresses and media paths', () => {
    for (const v of [undefined, null, '', '  ', 'studio', 'waveform', 'https://example.com/a.webp', 'https://x.supabase.co/storage/v1/object/public/media/academy/a-b.jpg', 'media/academy/lesson-room.webp'])
      expect(isValidCover(v), String(v)).toBe(true)
  })
  it('refuses anything that could break out of url("...") or reach elsewhere', () => {
    for (const v of [
      'http://example.com/a.png',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      '//evil.example/a.png',
      '/media/a.webp',
      'media/../secret.png',
      'media/a b.webp',
      'https://example.com/a.png")',
      "https://example.com/a'.png",
      'https://example.com/(a).png',
      'https://example.com/a\\b.png',
      'https://example.com/<a>.png',
      'https://example.com/a..b.png',
      'https://',
      'not-a-known-key',
      'Studio'
    ])
      expect(isValidCover(v), v).toBe(false)
  })
  it('limits the length', () => {
    const base = 'https://example.com/'
    expect(isValidCover(base + 'a'.repeat(E.coverMax - base.length))).toBe(true)
    expect(isValidCover(base + 'a'.repeat(E.coverMax - base.length + 1))).toBe(false)
  })
  it('is part of course and lesson checks', () => {
    expect(checkCourse({ ...course, cover: 'studio' })).toBeNull()
    expect(checkCourse({ ...course, cover: 'http://example.com/a.png' })).toBe('cover')
    const lesson = { courseId: 'c', title: { tr: 'Ders', en: 'Lesson' }, body: { tr: '', en: '' }, minutes: 3, quiz: [] }
    expect(checkLesson({ ...lesson, cover: 'media/a.webp' })).toBeNull()
    expect(checkLesson({ ...lesson, cover: 'media/../a.webp' })).toEqual({ code: 'cover' })
  })
})

describe('coverSrc', () => {
  it('resolves media paths against the base path and leaves addresses alone', () => {
    expect(coverSrc('media/academy/a.webp', '/')).toBe('/media/academy/a.webp')
    expect(coverSrc('media/academy/a.webp', '/site')).toBe('/site/media/academy/a.webp')
    expect(coverSrc('https://example.com/a.webp', '/')).toBe('https://example.com/a.webp')
    expect(coverSrc('studio', '/')).toBe('/media/banners/studio.webp')
  })
  it('gives nothing for empty or refused values', () => {
    expect(coverSrc('', '/')).toBeUndefined()
    expect(coverSrc(undefined, '/')).toBeUndefined()
    expect(coverSrc('javascript:alert(1)', '/')).toBeUndefined()
  })
})
