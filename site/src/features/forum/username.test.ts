import { describe, expect, it } from 'vitest'

import { checkUsername } from './username'

const code = (raw: string) => {
  try {
    checkUsername(raw)
    return 'ok'
  } catch (e) {
    return (e as { code: string }).code
  }
}

describe('checkUsername', () => {
  it('accepts and trims a plain name', () => {
    expect(checkUsername('  ilke_g.2  ')).toBe('ilke_g.2')
  })

  it('rejects names that are too short or too long', () => {
    expect(code('ab')).toBe('name-short')
    expect(code('a'.repeat(25))).toBe('name-long')
  })

  it('rejects spaces, Turkish letters and symbols', () => {
    expect(code('cagri gunes')).toBe('name-chars')
    expect(code('çağrıgüneş')).toBe('name-chars')
    expect(code('cagri@home')).toBe('name-chars')
  })

  it('keeps reserved names away, whatever the case', () => {
    expect(code('Admin')).toBe('name-taken')
    expect(code('EVA')).toBe('name-taken')
    expect(code('hasarmedya')).toBe('name-taken')
  })
})
