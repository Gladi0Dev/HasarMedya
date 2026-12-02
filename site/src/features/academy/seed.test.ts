import { describe, expect, it } from 'vitest'
import { SEED_COURSES, SEED_LESSONS, seedAnswers } from './seed'
import type { Localized } from './types'

const filled = (t: Localized) => t.tr.trim().length > 0 && t.en.trim().length > 0

describe('seed data integrity', () => {
  it('has unique ids', () => {
    const ids = [...SEED_COURSES.map((c) => c.id), ...SEED_LESSONS.map((l) => l.id)]
    expect(new Set(ids).size).toBe(ids.length)
    const q = SEED_LESSONS.flatMap((l) => l.quiz.map((x) => x.id))
    expect(new Set(q).size).toBe(q.length)
  })

  it('points every lesson at an existing course', () => {
    const courses = new Set(SEED_COURSES.map((c) => c.id))
    for (const l of SEED_LESSONS) expect(courses.has(l.courseId), l.id).toBe(true)
  })

  it('numbers lessons 1..n without gaps inside each course', () => {
    for (const c of SEED_COURSES) {
      const orders = SEED_LESSONS.filter((l) => l.courseId === c.id)
        .map((l) => l.order)
        .sort((a, b) => a - b)
      expect(orders, c.id).toEqual(orders.map((_, i) => i + 1))
    }
  })

  it('keeps course totals consistent with the lessons', () => {
    for (const c of SEED_COURSES) {
      const lessons = SEED_LESSONS.filter((l) => l.courseId === c.id)
      expect(c.lessonCount).toBe(lessons.length)
      expect(c.minutes).toBe(lessons.reduce((s, l) => s + l.minutes, 0))
      expect(c.minutes).toBeGreaterThan(0)
    }
  })

  it('has filled TR and EN text on every question and option, and at least two options', () => {
    // Options are Localized pairs, so TR and EN option counts are equal by construction.
    for (const l of SEED_LESSONS)
      for (const q of l.quiz) {
        expect(q.options.length, q.id).toBeGreaterThanOrEqual(2)
        for (const o of q.options) expect(filled(o), q.id).toBe(true)
        expect(filled(q.prompt), q.id).toBe(true)
      }
  })

  it('agrees with hasQuiz', () => {
    for (const l of SEED_LESSONS) expect(l.hasQuiz, l.id).toBe(l.quiz.length > 0)
  })

  it('has an answer key per quiz with an in-range index per question', () => {
    for (const l of SEED_LESSONS.filter((x) => x.quiz.length > 0)) {
      const key = seedAnswers[l.id]
      expect(key, l.id).toBeDefined()
      expect(key.length, l.id).toBe(l.quiz.length)
      key.forEach((a, i) => {
        expect(Number.isInteger(a)).toBe(true)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(a).toBeLessThan(l.quiz[i].options.length)
      })
    }
  })

  it('has no answer key for a lesson without a quiz', () => {
    const withQuiz = new Set(SEED_LESSONS.filter((l) => l.quiz.length > 0).map((l) => l.id))
    for (const id of Object.keys(seedAnswers)) expect(withQuiz.has(id), id).toBe(true)
  })

  it('has no empty TR or EN text', () => {
    for (const c of SEED_COURSES) {
      expect(filled(c.title), c.id).toBe(true)
      expect(filled(c.summary), c.id).toBe(true)
    }
    for (const l of SEED_LESSONS) {
      expect(filled(l.title), l.id).toBe(true)
      expect(filled(l.body), l.id).toBe(true)
      expect(l.minutes, l.id).toBeGreaterThan(0)
    }
  })
})
