import { beforeEach, describe, expect, it } from 'vitest'
import { installMemoryStorage } from '../../test-support/browserStubs'

import { localForumApi as api, resetDemo } from './localApi'
import { ForumError } from './types'

installMemoryStorage()

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    if (e instanceof ForumError) return e.code
    throw e
  }
  return 'no-error'
}

beforeEach(() => {
  resetDemo()
})

describe('localApi setBanner', () => {
  it('needs a signed-in member', async () => {
    expect(await codeOf(api.setBanner('studio'))).toBe('auth-required')
  })

  it('refuses a plain member', async () => {
    await api.signInWithCallsign('NewVoice')
    expect(await codeOf(api.setBanner('studio'))).toBe('forbidden')
    expect(api.session()?.banner).toBeUndefined()
  })

  it('lets an instructor set it, and null clears it', async () => {
    const me = await api.signInWithCallsign('Teacher')
    await api.setRole(me.id, 'instructor')
    await api.setBanner('nebula')
    expect(api.session()?.banner).toBe('nebula')
    await api.setBanner(null)
    expect(api.session()?.banner).toBeUndefined()
    expect('banner' in (api.session() ?? {})).toBe(false)
  })

  it('refuses a key that is not a ready-made background', async () => {
    const me = await api.signInWithCallsign('Teacher')
    await api.setRole(me.id, 'instructor')
    expect(await codeOf(api.setBanner('nope'))).toBe('failed')
    expect(await codeOf(api.setBanner('../x'))).toBe('failed')
    expect(api.session()?.banner).toBeUndefined()
  })

  it('lets moderators and admins set it too', async () => {
    const me = await api.signInWithCallsign('Boss')
    await api.setRole(me.id, 'admin')
    await api.setBanner('booth')
    expect(api.session()?.banner).toBe('booth')
  })
})
