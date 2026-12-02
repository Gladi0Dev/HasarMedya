// Words that mean the same thing to a customer, in folded form (see fold() in
// text.ts). A question word is also tried as every other word in its group, so
// "maliyet" finds the entry that says "fiyat". Only the question is widened;
// the knowledge stays as the crew wrote it. Keep the groups few and tight:
// every group can pull an unrelated entry into a match.

const GROUPS: string[] = [
  'ucret fiyat maliyet tarife price pricing cost charge fee',
  'ceviri lokalizasyon yerellestirme translate translation localize localization localise',
  'teslim sure deadline delivery duration takvim schedule',
  'iletisim contact eposta posta email mail',
  'katil join basvuru apply application',
  'giris login signin oturum',
  'hesap account',
  'sil silmek delete remove kaldir',
  'gizlilik privacy kvkk gdpr',
  'sikayet report bildir abuse',
  'revizyon revision duzeltme degisiklik feedback',
  'bagimsiz indie',
  'gelistirici developer studyo studio',
  'ucretsiz free bedava',
  'yayin stream broadcast podcast',
  'dosya file format'
]

// Same cut as stems() in text.ts, so the groups line up with what is compared.
const STEM = 6

const byStem = new Map<string, string[]>()
for (const group of GROUPS) {
  const members = [...new Set(group.split(' ').map((w) => w.slice(0, STEM)))]
  for (const m of members) byStem.set(m, members)
}

/** The other stems that mean the same as this one (empty when there are none). */
export function synonymsOf(stem: string): string[] {
  return (byStem.get(stem) ?? []).filter((s) => s !== stem)
}
