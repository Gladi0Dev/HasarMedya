import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installMemoryStorage } from '../../test-support/browserStubs'

// A fake forum session; `null` means signed out. forum/api is mocked so the real module
// (and the Supabase client behind it) is never loaded.
const state = vi.hoisted(() => ({ user: null as { id: string; banner?: string } | null }))
vi.mock('../forum/api', () => ({
  forumApi: { session: () => state.user, subscribe: () => () => {} }
}))

import { localXpApi } from './localApi'
import { shiftDay } from './streak'
import { dayRef } from './types'

const storage = installMemoryStorage()

beforeEach(() => {
  storage.clear()
  state.user = { id: 'user-1' }
})

describe('localXpApi.record', () => {
  it('returns nothing when signed out, and stores nothing', async () => {
    state.user = null
    expect(await localXpApi.record('lesson', 'l1')).toEqual([])
    state.user = { id: 'user-1' }
    expect((await localXpApi.summary()).xp).toBe(0)
  })

  it('gives the listed amount once per (kind, ref)', async () => {
    const first = await localXpApi.record('lesson', 'l1')
    expect(first).toHaveLength(1)
    expect(first[0].amount).toBe(20)
    expect(await localXpApi.record('lesson', 'l1')).toEqual([])
    expect((await localXpApi.summary()).xp).toBe(20)
  })

  it('treats the same ref under another kind as a new award', async () => {
    await localXpApi.record('lesson', 'l1')
    expect(await localXpApi.record('quiz', 'l1')).toHaveLength(1)
    expect((await localXpApi.summary()).xp).toBe(50)
  })

  it('ignores an empty ref and an unknown kind', async () => {
    expect(await localXpApi.record('lesson', '')).toEqual([])
    expect(await localXpApi.record('nope' as never, 'x')).toEqual([])
  })

  it('keeps each member separate', async () => {
    await localXpApi.record('lesson', 'l1')
    state.user = { id: 'user-2' }
    expect(await localXpApi.record('lesson', 'l1')).toHaveLength(1)
    expect((await localXpApi.summary()).xp).toBe(20)
  })

  it('stops forum XP at the daily cap of 30', async () => {
    for (const ref of ['t1', 't2', 't3']) expect(await localXpApi.record('thread', ref)).toHaveLength(1)
    expect((await localXpApi.summary()).xp).toBe(30)
    expect(await localXpApi.record('thread', 't4')).toEqual([])
    expect(await localXpApi.record('reply', 'p1')).toEqual([])
    expect((await localXpApi.summary()).xp).toBe(30)
  })

  it('gives a partial amount when only some of the allowance is left', async () => {
    for (let i = 0; i < 5; i++) await localXpApi.record('reply', `p${i}`) // 25 XP
    const last = await localXpApi.record('thread', 't1') // 10 would exceed the cap: 5 left
    expect(last).toHaveLength(1)
    expect(last[0].amount).toBe(5)
    expect((await localXpApi.summary()).xp).toBe(30)
  })

  it('does not count forum XP against lesson XP', async () => {
    for (const ref of ['t1', 't2', 't3']) await localXpApi.record('thread', ref)
    expect(await localXpApi.record('lesson', 'l1')).toHaveLength(1)
    expect((await localXpApi.summary()).xp).toBe(50)
  })
})

describe('localXpApi.summary', () => {
  it('is empty when signed out', async () => {
    state.user = null
    expect(await localXpApi.summary()).toEqual({ xp: 0, recent: [] })
  })

  it('lists recent events newest first', async () => {
    await localXpApi.record('lesson', 'a')
    await localXpApi.record('lesson', 'b')
    const s = await localXpApi.summary()
    expect(s.recent.map((e) => e.ref)).toEqual(['b', 'a'])
  })
})

/** Seeds the demo store with earlier 'daily' days for user-1. */
function seedDaily(back: number) {
  const given: string[] = []
  for (let i = 1; i <= back; i++) given.push(`daily:${shiftDay(dayRef(), -i)}`)
  const w = (globalThis as unknown as { window: { localStorage: Storage } }).window
  w.localStorage.setItem(
    'hasar:xp',
    JSON.stringify({ 'user-1': { total: 0, events: [], given, forum: { day: '', xp: 0 } } })
  )
}

describe('localXpApi new kinds', () => {
  it('gives the daily visit once a day, whatever ref comes in', async () => {
    const first = await localXpApi.record('daily', 'whatever')
    expect(first).toHaveLength(1)
    expect(first[0].ref).toBe(dayRef())
    expect(first[0].amount).toBe(5)
    expect(await localXpApi.record('daily', dayRef())).toEqual([])
    const s = await localXpApi.summary()
    expect(s.days).toEqual([dayRef()])
    expect(s.today).toHaveLength(1)
  })

  it('gives wizard and check once a day', async () => {
    expect((await localXpApi.record('wizard', 'x'))[0].amount).toBe(5)
    expect((await localXpApi.record('check', 'x'))[0].amount).toBe(10)
    expect(await localXpApi.record('wizard', 'y')).toEqual([])
  })

  it('refuses to hand out a streak on request', async () => {
    expect(await localXpApi.record('streak', '2026-01-07')).toEqual([])
  })

  it('pays the streak on the seventh day in a row', async () => {
    seedDaily(6)
    const events = await localXpApi.record('daily', dayRef())
    expect(events.map((e) => e.kind)).toEqual(['daily', 'streak'])
    expect(events[1].amount).toBe(50)
    expect(await localXpApi.record('daily', dayRef())).toEqual([])
  })

  it('does not pay a streak on day six', async () => {
    seedDaily(5)
    expect((await localXpApi.record('daily', dayRef())).map((e) => e.kind)).toEqual(['daily'])
  })

  it('pays the profile award once, and only with a background', async () => {
    expect(await localXpApi.record('profile', 'first')).toEqual([])
    state.user = { id: 'user-1', banner: 'studio' }
    const e = await localXpApi.record('profile', 'whatever')
    expect(e).toHaveLength(1)
    expect(e[0].ref).toBe('first')
    expect(e[0].amount).toBe(15)
    expect(await localXpApi.record('profile', 'first')).toEqual([])
  })
})
