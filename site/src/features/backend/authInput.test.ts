import { describe, expect, it } from 'vitest'
import { classifyAuthError, isValidEmail, normalizeEmail } from './authInput'

describe('isValidEmail', () => {
  it('accepts ordinary addresses', () => {
    expect(isValidEmail('ada@example.com')).toBe(true)
    expect(isValidEmail('  Ada.Lovelace+hasar@mail.example.co.uk ')).toBe(true)
  })
  it('rejects typos and junk', () => {
    for (const bad of ['', 'ada', 'ada@', '@example.com', 'ada@example', 'ada@@example.com', 'a da@example.com']) {
      expect(isValidEmail(bad)).toBe(false)
    }
    expect(isValidEmail('ada@.com')).toBe(false)
    expect(isValidEmail('ada@example.c')).toBe(false)
    expect(isValidEmail(`${'a'.repeat(250)}@example.com`)).toBe(false)
  })
  it('normalizes case and spaces', () => {
    expect(normalizeEmail('  Ada@Example.COM ')).toBe('ada@example.com')
  })
})

describe('classifyAuthError', () => {
  it('detects rate limits', () => {
    expect(classifyAuthError({ status: 429 })).toBe('rate-limited')
    expect(classifyAuthError({ code: 'over_email_send_rate_limit' })).toBe('rate-limited')
  })
  it('detects a disabled provider', () => {
    expect(classifyAuthError({ code: 'email_provider_disabled' })).toBe('provider-disabled')
    expect(
      classifyAuthError({
        status: 400,
        message: 'Unsupported provider: provider is not enabled'
      })
    ).toBe('provider-disabled')
    expect(classifyAuthError({ code: 'signup_disabled' })).toBe('provider-disabled')
  })
  it('detects network failures', () => {
    expect(classifyAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network')
    expect(classifyAuthError(new TypeError('Failed to fetch'))).toBe('network')
  })
  it('falls back to failed', () => {
    expect(classifyAuthError({ status: 500, message: 'boom' })).toBe('failed')
    expect(classifyAuthError(null)).toBe('failed')
  })
})
