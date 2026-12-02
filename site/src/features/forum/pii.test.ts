import { describe, expect, it } from 'vitest'
import { findPersonalData, redactPersonalData } from './pii'

// All values below are invented examples.
// - 4242 4242 4242 4242 is the well-known payment-provider test card (passes Luhn).
// - 4242 4242 4242 4241 differs in the last digit, so it fails Luhn.
// - T.C. ID 10000000078 is made up to satisfy the algorithm: digits 1,0,0,0,0,0,0,0,0 give
//   odd positions 1+0+0+0+0 = 1 and even positions 0, so d10 = (1*7 - 0) % 10 = 7 and
//   d11 = (digit sum 1+7) % 10 = 8.
// - IBAN GB82 WEST 1234 5698 7654 32 is the standard documentation example.
const VALID_TC = '10000000078'
const CARD_OK = '4242 4242 4242 4242'
const CARD_BAD = '4242 4242 4242 4241'
const IBAN_OK = 'GB82 WEST 1234 5698 7654 32'

describe('findPersonalData', () => {
  it('finds nothing in plain text', () => {
    expect(findPersonalData('Mic distance of 15 cm works for me, in 2024.')).toEqual([])
  })
  it('finds an email', () => {
    expect(findPersonalData('write to someone@example.com please')).toEqual(['email'])
  })
  it('finds a phone number', () => {
    expect(findPersonalData('call +90 555 123 45 67 today')).toContain('phone')
  })
  it('finds a valid national ID but not an invalid one', () => {
    expect(findPersonalData(`id ${VALID_TC}`)).toContain('nationalId')
    expect(findPersonalData('id 12345678901')).not.toContain('nationalId')
  })
  it('finds a Luhn-valid card and not a failing one', () => {
    expect(findPersonalData(`card ${CARD_OK}`)).toContain('card')
    expect(findPersonalData(`card ${CARD_BAD}`)).not.toContain('card')
  })
  it('finds a valid IBAN and not one with a broken checksum', () => {
    expect(findPersonalData(`iban ${IBAN_OK}`)).toContain('iban')
    expect(findPersonalData('iban GB83 WEST 1234 5698 7654 32')).not.toContain('iban')
  })
  it('lists each kind once', () => {
    expect(findPersonalData('a@example.com b@example.com')).toEqual(['email'])
  })
})

describe('redactPersonalData', () => {
  it('replaces each kind with a placeholder', () => {
    expect(redactPersonalData('mail someone@example.com')).toBe('mail [email]')
    expect(redactPersonalData(`id ${VALID_TC}`)).toBe('id [id]')
    expect(redactPersonalData(`card ${CARD_OK}`)).toBe('card [card]')
    expect(redactPersonalData(`iban ${IBAN_OK}`)).toBe('iban [iban]')
    expect(redactPersonalData('call +90 555 123 45 67')).toBe('call [phone]')
  })
  it('leaves ordinary text alone', () => {
    const text = 'Keep the mic 15 cm away and aim for -12 dBFS.'
    expect(redactPersonalData(text)).toBe(text)
  })
  it('is stricter than find: an invalid long digit run is still removed', () => {
    expect(redactPersonalData('x 1234567890123456789 y')).toBe('x [number] y')
  })
})
