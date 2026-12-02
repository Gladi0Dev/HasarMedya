// Personal-data check for forum posts, run before anything is sent.
//
// Doxxing (posting someone's private details) is one of the risks named in the
// Hasar Academy data-protection assessment. ID numbers, IBANs and card numbers
// are never needed in a craft forum, so posts containing them are stopped.
// E-mail addresses and phone numbers can be legitimate (a studio's contact
// line), so the writer is warned and can post anyway.

export type PiiKind = 'email' | 'phone' | 'iban' | 'nationalId' | 'card'

/** Kinds that stop the post outright. */
export const BLOCKED_KINDS: readonly PiiKind[] = ['nationalId', 'iban', 'card']

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/u
const NUMBER_RUN = /\+?\d[\d \-().]{7,}\d/g
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/gi
// Card numbers are written in one run or in groups of four; this keeps date ranges out.
const CARD_SHAPE = /^(?:\d{13,19}|\d{4}(?:[ -]\d{4}){2,3}(?:[ -]?\d{1,3})?)$/

/** Turkish national ID (T.C. Kimlik No): 11 digits with two check digits. */
function isTurkishId(d: string): boolean {
  if (!/^[1-9]\d{10}$/.test(d)) return false
  const n = [...d].map(Number)
  const odd = n[0] + n[2] + n[4] + n[6] + n[8]
  const even = n[1] + n[3] + n[5] + n[7]
  const d10 = (((odd * 7 - even) % 10) + 10) % 10
  const d11 = n.slice(0, 10).reduce((a, b) => a + b, 0) % 10
  return n[9] === d10 && n[10] === d11
}

/** Luhn check used by payment card numbers. */
function passesLuhn(d: string): boolean {
  let sum = 0
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i])
    if (i % 2 === 1) {
      x *= 2
      if (x > 9) x -= 9
    }
    sum += x
  }
  return sum % 10 === 0
}

/** IBAN check: move the first four characters to the end, letters to numbers, mod 97 = 1. */
function isIban(raw: string): boolean {
  const s = raw.replace(/ /g, '').toUpperCase()
  if (s.length < 15 || s.length > 34) return false
  const moved = s.slice(4) + s.slice(0, 4)
  let rest = 0
  for (const ch of moved) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55)
    for (const digit of v) rest = (rest * 10 + Number(digit)) % 97
  }
  return rest === 1
}

/** The kinds of personal data found in the text, each listed once. */
export function findPersonalData(text: string): PiiKind[] {
  const found = new Set<PiiKind>()
  if (EMAIL.test(text)) found.add('email')

  for (const m of text.matchAll(IBAN)) {
    if (isIban(m[0])) found.add('iban')
  }

  for (const m of text.matchAll(NUMBER_RUN)) {
    const digits = m[0].replace(/\D/g, '')
    if (digits.length === 11 && isTurkishId(digits)) found.add('nationalId')
    else if (CARD_SHAPE.test(m[0].trim()) && passesLuhn(digits)) found.add('card')
    else if (digits.length >= 10 && digits.length <= 15) found.add('phone')
  }
  return [...found]
}

/** Length of the leading part of `run` that is a valid IBAN (trailing words the pattern swallowed are cut off), or 0. */
function ibanLength(run: string): number {
  for (let end = run.length; end >= 15; end--) {
    if (isIban(run.slice(0, end))) return run.slice(0, end).trimEnd().length
  }
  return 0
}

/**
 * The text with personal data replaced by placeholders, for places that keep
 * text (E.V.A's question log). Stricter than findPersonalData: any long run of
 * digits goes, valid or not, because a mistyped ID number is still an ID number.
 */
export function redactPersonalData(text: string): string {
  return text
    .replace(new RegExp(EMAIL.source, 'gu'), '[email]')
    .replace(IBAN, (m) => {
      const n = ibanLength(m)
      return n ? `[iban]${m.slice(n)}` : m
    })
    .replace(NUMBER_RUN, (m) => {
      const digits = m.replace(/\D/g, '')
      if (digits.length === 11 && isTurkishId(digits)) return '[id]'
      if (CARD_SHAPE.test(m.trim()) && passesLuhn(digits)) return '[card]'
      if (digits.length > 15) return '[number]'
      if (digits.length >= 9) return '[phone]'
      return m
    })
}
