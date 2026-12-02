// Text helpers for E.V.A's matching. Turkish adds suffixes to words
// ("fiyat", "fiyatlarınız"), so words are compared by their first letters
// instead of exactly. Accents are folded so "ucret" finds "ücret".

const STOPWORDS = new Set(
  [
    // English
    'a an the is are was were be been am i you we they he she it me my your our of to in on at for and or but',
    'do does did can could would should will what which who whom how why when where this that these those there',
    'with about from by as please hi just any some have has had not no yes so if then than want need like know tell',
    'also too really very much many get got make give us them their its there here more most other else ever',
    // Turkish (folded)
    'bir ve ile mi mu de da ki bu su o ben sen biz siz onlar ne nasil neden nicin hangi kim kac icin',
    'gibi daha cok en ama fakat veya ya hem var yok midir acaba lutfen bana sana bize size beni seni',
    'da de dahi ayrica yine hala zaten sadece yalnizca baska biraz simdi',
    'olarak olan oldu olur ise diye kadar sonra once her hic tum butun sey seyi',
    // Greetings are handled as intents; they shouldn't dilute a real question.
    'merhaba merhabalar selam selamlar slm hello hey tesekkurler tesekkur thanks',
    'istiyorum istiyoruz ediyorsunuz ediyor eder musunuz misiniz musun misin yapiyorsunuz nedir neler',
    // "Do you do X?" in Turkish is "X yapıyor musunuz?"; the verb says nothing about X.
    'yapiyor yapiyoruz yapar yapabilir yapabiliyor yapabilirsiniz'
  ]
    .join(' ')
    .split(' ')
)

/** Lowercase, accents and Turkish letters folded, punctuation turned into spaces. */
export function fold(text: string): string {
  return text
    .replace(/[İI]/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const STEM = 6

/** Meaningful words, cut to their first letters. */
export function stems(text: string): string[] {
  return fold(text)
    .split(' ')
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map((w) => w.slice(0, STEM))
}

/** True when two words differ by one typo: a changed, missing or extra letter, or two swapped neighbours. */
function oneEditApart(a: string, b: string): boolean {
  const gap = a.length - b.length
  if (gap > 1 || gap < -1) return false
  const [s, l] = a.length <= b.length ? [a, b] : [b, a]
  let i = 0
  while (i < s.length && s[i] === l[i]) i++
  if (i === s.length) return true // one extra letter at the end
  if (s.length === l.length) {
    // A changed or swapped letter in a five-letter word is too often another word ("yarin" / "yayin").
    if (s.length < 6) return false
    if (s.slice(i + 1) === l.slice(i + 1)) return true // changed letter
    return s[i] === l[i + 1] && s[i + 1] === l[i] && s.slice(i + 2) === l.slice(i + 2) // swapped neighbours
  }
  return s.slice(i) === l.slice(i + 1) // missing letter
}

/** Typo matching only for longer stems; on short words one edit is a different word ("oyun" / "oyna"). */
const TYPO_MIN = 5

/**
 * How alike two stems are: 1 for the same word, 0.7 when one starts with the other ("oyun" / "oyunla"),
 * 0.6 for one typo ("dublj" / "dubla"), else 0. Typos rank below prefixes so a real match always wins.
 */
export function likeness(a: string, b: string): number {
  if (a === b) return 1
  const short = a.length < b.length ? a : b
  const long = a.length < b.length ? b : a
  if (short.length >= 3 && long.startsWith(short)) return 0.7
  return a.length >= TYPO_MIN && b.length >= TYPO_MIN && oneEditApart(a, b) ? 0.6 : 0
}

export const sameWord = (a: string, b: string): boolean => likeness(a, b) > 0
