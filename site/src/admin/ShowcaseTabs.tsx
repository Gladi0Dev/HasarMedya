import { useContent } from '../content/store'
import { type Text, type VoiceLine, WORK_CATEGORIES, type Work, pick } from '../content/types'
import { useI18n, useT } from '../i18n'
import { Collection, type EditorProps } from './Collection'
import { Bilingual, Chips, MediaInput, TextInput } from './fields'

const blank = (): Text => ({ en: '' })
const filled = (x: Text | undefined) => Boolean(x && x.en.trim())

/** Drops empty optional fields so the JSON stays tidy. */
function tidy<T extends object>(value: T): T {
  const next = { ...value } as Record<string, unknown>
  for (const [k, v] of Object.entries(next)) {
    if (v === undefined || v === '' || (typeof v === 'object' && v !== null && 'en' in v && !(v as Text).en && !(v as Text).tr)) {
      delete next[k]
    }
  }
  return next as T
}

// ---------- Our work ----------

export function WorksTab() {
  const t = useT()
  const { locale } = useI18n()
  return (
    <Collection
      contentKey="works"
      reorderable
      searchText={(w) => pick(w.title, locale)}
      idFrom={(w) => w.title.en}
      renderRow={(w) => (
        <span className="row__game">
          {w.image ? <img className="row__thumb" src={w.image} alt="" loading="lazy" /> : <span className="row__thumb row__thumb--empty" />}
          <span className="row__text">
            <span className="row__title">
              {w.featured && <span aria-hidden="true">★ </span>}
              {pick(w.title, locale)}
            </span>
            <span className="row__meta">{[t.works.categories[w.category], w.year].filter(Boolean).join(' / ')}</span>
          </span>
        </span>
      )}
      create={(): Work => ({ id: '', title: blank(), category: 'dubbing', credit: blank() })}
      validate={(w) => {
        if (!filled(w.title)) return t.admin.required(t.admin.fields.title)
        if (!filled(w.credit)) return t.admin.required(t.admin.fields.credit)
        if (w.link && !/^https?:\/\//.test(w.link)) return t.admin.fields.linkInvalid
        return null
      }}
      Editor={WorkEditor}
    />
  )
}

function WorkEditor({ value: w, onChange }: EditorProps<Work>) {
  const t = useT()
  const f = t.admin.fields
  const set = <K extends keyof Work>(key: K, v: Work[K]) => onChange(tidy({ ...w, [key]: v }))
  return (
    <div className="form-grid">
      <Bilingual id="work-title" label={f.title} value={w.title} onChange={(v) => set('title', v)} />
      <Chips
        single
        legend={f.category}
        options={WORK_CATEGORIES.map((c) => ({ value: c, label: t.works.categories[c] }))}
        selected={[w.category]}
        onChange={([v]) => set('category', v)}
      />
      <Bilingual id="work-credit" label={f.credit} hint={f.creditHint} value={w.credit} onChange={(v) => set('credit', v)} />
      <Bilingual id="work-description" label={f.description} value={w.description} onChange={(v) => set('description', v)} multiline />
      <MediaInput id="work-image" label={f.cover} hint={f.coverHint} kind="image" folder="works" value={w.image ?? ''} onChange={(v) => set('image', v || undefined)} />
      <div className="inline-fields">
        <TextInput id="work-link" label={f.link} hint={f.linkHint} type="url" value={w.link ?? ''} onChange={(v) => set('link', v.trim() || undefined)} className="grow" />
        <TextInput id="work-year" label={f.year} type="number" value={w.year ? String(w.year) : ''} onChange={(v) => set('year', v ? Number(v) : undefined)} />
      </div>
      <label className="check">
        <input type="checkbox" checked={!!w.featured} onChange={(e) => set('featured', e.target.checked || undefined)} />
        {f.featured}
      </label>
    </div>
  )
}

// ---------- Voice lines ----------

export function VoicesTab() {
  const t = useT()
  const { locale } = useI18n()
  return (
    <>
      <p className="afield__hint tab-intro">{t.admin.voicesIntro}</p>
      <Collection
        contentKey="voices"
        reorderable
        searchText={(v) => `${v.speaker} ${pick(v.line, locale)}`}
        idFrom={(v) => `${v.speaker} ${v.line.en.split(/\s+/).slice(0, 4).join(' ')}`}
        renderRow={(v) => (
          <span className="row__text">
            <span className="row__title">
              {v.speaker}
              {v.role ? ` · ${pick(v.role, locale)}` : ''}
            </span>
            <span className="row__meta">
              {v.audio ? '♪ ' : ''}“{pick(v.line, locale)}”
            </span>
          </span>
        )}
        create={(): VoiceLine => ({ id: '', speaker: '', line: blank() })}
        validate={(v) => {
          if (!v.speaker.trim()) return t.admin.required(t.admin.fields.speaker)
          if (!filled(v.line)) return t.admin.required(t.admin.fields.line)
          return null
        }}
        Editor={VoiceEditor}
      />
    </>
  )
}

function VoiceEditor({ value: v, onChange }: EditorProps<VoiceLine>) {
  const t = useT()
  const f = t.admin.fields
  const crew = useContent()?.crew ?? []
  const set = <K extends keyof VoiceLine>(key: K, val: VoiceLine[K]) => onChange(tidy({ ...v, [key]: val }))
  return (
    <div className="form-grid">
      <TextInput id="voice-speaker" label={f.speaker} hint={f.speakerHint} value={v.speaker} onChange={(val) => set('speaker', val)} list="voice-speakers" />
      <datalist id="voice-speakers">
        {crew.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>
      <Bilingual id="voice-role" label={f.voiceRole} hint={f.voiceRoleHint} value={v.role} onChange={(val) => set('role', val)} />
      <Bilingual id="voice-line" label={f.line} value={v.line} onChange={(val) => set('line', val)} multiline />
      <MediaInput id="voice-audio" label={f.recording} hint={f.recordingHint} kind="audio" folder="voices" value={v.audio ?? ''} onChange={(val) => set('audio', val || undefined)} />
    </div>
  )
}
