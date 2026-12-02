import { describe, expect, it } from 'vitest'

import { type Mark, applyMark, cleanMarks, idsWith, isValidMark, mergeMarks, statusOf, toggled } from './types'
import { isMissingTable } from './supabaseApi'

const m = (kind: Mark['kind'], id: string, status: Mark['status'], at = '2026-12-01T00:00:00Z'): Mark => ({ kind, id, status, at })

describe('marks', () => {
  it('only accepts the status pairs the table accepts', () => {
    expect(isValidMark('game', 'want')).toBe(true)
    expect(isValidMark('game', 'interested')).toBe(false)
    expect(isValidMark('course', 'interested')).toBe(true)
    expect(isValidMark('course', 'played')).toBe(false)
    expect(isValidMark('book', 'want')).toBe(false)
  })

  it('cleans a stored list', () => {
    const list = cleanMarks([m('game', 'a', 'want'), m('game', 'a', 'played'), { kind: 'game', id: '', status: 'want' }, null, m('course', 'c', 'played'), 5])
    expect(list.map((x) => `${x.kind}:${x.id}:${x.status}`)).toEqual(['game:a:want'])
    expect(cleanMarks('nope')).toEqual([])
  })

  it('sets, replaces and clears a mark', () => {
    let list = applyMark([], 'game', 'a', 'want', 't1')
    list = applyMark(list, 'game', 'a', 'played', 't2')
    expect(list).toEqual([m('game', 'a', 'played', 't2')])
    list = applyMark(list, 'course', 'a', 'interested', 't3')
    expect(list).toHaveLength(2) // same id, different kind
    expect(applyMark(list, 'game', 'a', null, 't4')).toEqual([m('course', 'a', 'interested', 't3')])
  })

  it('pressing the chosen button again removes the mark', () => {
    expect(toggled(undefined, 'want')).toBe('want')
    expect(toggled('want', 'want')).toBeNull()
    expect(toggled('want', 'played')).toBe('played')
  })

  it('reads a status and lists ids newest first', () => {
    const list = [m('game', 'a', 'want', '2026-01-01'), m('game', 'b', 'want', '2026-03-01'), m('game', 'c', 'played')]
    expect(statusOf(list, 'game', 'b')).toBe('want')
    expect(statusOf(list, 'course', 'b')).toBeUndefined()
    expect(idsWith(list, 'game', 'want')).toEqual(['b', 'a'])
  })

  it('merges a local list into the server list, the server winning a clash', () => {
    const server = [m('game', 'a', 'played')]
    const local = [m('game', 'a', 'want'), m('game', 'b', 'not_interested')]
    const merged = mergeMarks(server, local)
    expect(statusOf(merged, 'game', 'a')).toBe('played')
    expect(statusOf(merged, 'game', 'b')).toBe('not_interested')
    expect(merged).toHaveLength(2)
  })
})

describe('a missing table', () => {
  it('is recognised from the error codes and messages Supabase gives', () => {
    expect(isMissingTable({ code: '42P01' })).toBe(true)
    expect(isMissingTable({ code: 'PGRST205', message: 'Could not find the table' })).toBe(true)
    expect(isMissingTable({ message: 'relation "public.member_marks" does not exist' })).toBe(true)
    expect(isMissingTable({ code: '42501', message: 'permission denied for table member_marks' })).toBe(false)
    expect(isMissingTable(null)).toBe(false)
  })
})
