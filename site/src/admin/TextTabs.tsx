import { useState } from 'react'

import { BANNERS, bannerUrl, isBannerKey } from '../config/banners'
import { saveContent, useContent } from '../content/store'
import {
  type CrewMember,
  type Service,
  type SiteContent,
  type Text,
  type TriviaQuestion,
  TRIVIA_CATEGORIES,
  pick
} from '../content/types'
import { useI18n, useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { Collection, type EditorProps } from './Collection'
import { Bilingual, Chips, MediaInput, TextInput, saveErrorText, savedText } from './fields'

const blank = (): Text => ({ en: '' })
const filled = (x: Text | undefined) => Boolean(x && x.en.trim())

// ---------- Trivia ----------

export function TriviaTab() {
  const t = useT()
  const { locale } = useI18n()
  return (
    <Collection
      contentKey="trivia"
      searchText={(q) => pick(q.question, locale)}
      idFrom={(q) => q.question.en.split(/\s+/).slice(0, 5).join(' ')}
      renderRow={(q) => (
        <span className="row__text">
          <span className="row__title">{pick(q.question, locale)}</span>
          <span className="row__meta">{t.trivia.categories[q.category]}</span>
        </span>
      )}
      create={(): TriviaQuestion => ({
        id: '',
        category: 'games',
        question: blank(),
        options: [blank(), blank(), blank(), blank()],
        explanation: blank()
      })}
      validate={(q) => {
        if (!filled(q.question)) return t.admin.required(t.admin.fields.question)
        if (!q.options.every(filled)) return t.admin.required(t.admin.fields.correct)
        if (!filled(q.explanation)) return t.admin.required(t.admin.fields.explanation)
        return null
      }}
      Editor={TriviaEditor}
    />
  )
}

function TriviaEditor({ value: q, onChange }: EditorProps<TriviaQuestion>) {
  const t = useT()
  const f = t.admin.fields
  return (
    <div className="form-grid">
      <Chips
        single
        legend={f.category}
        options={TRIVIA_CATEGORIES.map((c) => ({ value: c, label: t.trivia.categories[c] }))}
        selected={[q.category]}
        onChange={([v]) => onChange({ ...q, category: v })}
      />
      <Bilingual id="q-question" label={f.question} value={q.question} onChange={(v) => onChange({ ...q, question: v })} />
      {q.options.map((o, i) => (
        <Bilingual
          key={i}
          id={`q-option-${i}`}
          label={i === 0 ? f.correct : f.wrong(i)}
          value={o}
          onChange={(v) => {
            const options = [...q.options] as TriviaQuestion['options']
            options[i] = v
            onChange({ ...q, options })
          }}
        />
      ))}
      <Bilingual id="q-explanation" label={f.explanation} value={q.explanation} onChange={(v) => onChange({ ...q, explanation: v })} multiline />
    </div>
  )
}

// ---------- Crew ----------

export function CrewTab() {
  const t = useT()
  const { locale } = useI18n()
  return (
    <Collection
      contentKey="crew"
      reorderable
      searchText={(c) => c.name}
      idFrom={(c) => c.name}
      renderRow={(c) => (
        <span className="row__text">
          <span className="row__title">{c.name}</span>
          <span className="row__meta">{pick(c.role, locale)}</span>
        </span>
      )}
      create={(): CrewMember => ({ id: '', name: '', role: blank(), fields: blank() })}
      validate={(c) => {
        if (!c.name.trim()) return t.admin.required(t.admin.fields.name)
        if (!filled(c.role)) return t.admin.required(t.admin.fields.role)
        return null
      }}
      Editor={CrewEditor}
    />
  )
}

function CrewEditor({ value: c, onChange }: EditorProps<CrewMember>) {
  const t = useT()
  const f = t.admin.fields
  return (
    <div className="form-grid">
      <TextInput id="crew-name" label={f.name} value={c.name} onChange={(v) => onChange({ ...c, name: v })} />
      <Bilingual id="crew-role" label={f.role} value={c.role} onChange={(v) => onChange({ ...c, role: v })} />
      <Bilingual
        id="crew-voice"
        label={f.voice}
        value={c.voice}
        onChange={(v) => {
          const next: CrewMember = { ...c, voice: v }
          if (!v.en && !v.tr) delete next.voice
          onChange(next)
        }}
      />
      <Bilingual id="crew-fields" label={f.fieldsOfWork} value={c.fields} onChange={(v) => onChange({ ...c, fields: v })} />
      <TextInput
        id="crew-demo"
        label={f.demo}
        hint={f.demoHint}
        value={c.demo ?? ''}
        onChange={(v) => {
          const next: CrewMember = { ...c, demo: v.trim() }
          if (!next.demo) delete next.demo
          onChange(next)
        }}
      />
      <CrewBackground
        value={c.background ?? ''}
        onChange={(v) => {
          const next: CrewMember = { ...c, background: v }
          if (!v) delete next.background
          onChange(next)
        }}
      />
    </div>
  )
}

/** Ready-made backgrounds as a row of thumbnails, plus an upload / address field for a custom one. */
function CrewBackground({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT()
  const b = t.banners
  return (
    <fieldset className="afield banner-field">
      <legend className="field__label">{b.admin.label}</legend>
      <p className="afield__hint">{b.admin.hint}</p>
      <div className="banner-picker__grid" role="radiogroup" aria-label={b.admin.ready}>
        {[...BANNERS, null].map((key) => {
          const on = (key ?? '') === value
          const name = key ? (b.names[key] ?? key) : b.none
          return (
            <button
              key={key ?? 'none'}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={name}
              className={`banner-opt${on ? ' is-on' : ''}${key ? '' : ' banner-opt--none'}`}
              onClick={() => onChange(key ?? '')}
            >
              <span
                className="banner-opt__thumb"
                style={key ? { backgroundImage: `url("${bannerUrl(key)}")` } : undefined}
                aria-hidden="true"
              />
              <span className="banner-opt__name">{name}</span>
            </button>
          )
        })}
      </div>
      <MediaInput
        id="crew-background"
        label={b.admin.own}
        kind="image"
        folder="crew"
        value={isBannerKey(value) ? '' : value}
        onChange={onChange}
      />
    </fieldset>
  )
}

// ---------- Services ----------

export function ServicesTab() {
  const t = useT()
  const { locale } = useI18n()
  return (
    <Collection
      contentKey="services"
      reorderable
      searchText={(s) => pick(s.name, locale)}
      idFrom={(s) => s.name.en}
      renderRow={(s) => (
        <span className="row__text">
          <span className="row__title">{pick(s.name, locale)}</span>
        </span>
      )}
      create={(): Service => ({ id: '', name: blank(), description: blank() })}
      validate={(s) => {
        if (!filled(s.name)) return t.admin.required(t.admin.fields.name)
        if (!filled(s.description)) return t.admin.required(t.admin.fields.description)
        return null
      }}
      Editor={ServiceEditor}
    />
  )
}

function ServiceEditor({ value: s, onChange }: EditorProps<Service>) {
  const t = useT()
  return (
    <div className="form-grid">
      <Bilingual id="service-name" label={t.admin.fields.name} value={s.name} onChange={(v) => onChange({ ...s, name: v })} />
      <Bilingual
        id="service-description"
        label={t.admin.fields.description}
        value={s.description}
        onChange={(v) => onChange({ ...s, description: v })}
        multiline
      />
    </div>
  )
}

// ---------- Site ----------

export function SiteTab() {
  const t = useT()
  const content = useContent()
  const [value, setValue] = useState<SiteContent>(() => content!.site)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const f = t.admin.fields

  const save = async () => {
    setBusy(true)
    try {
      await saveContent('site', value)
      setError(null)
      showToast(savedText(t, 'site'))
    } catch (err) {
      setError(saveErrorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel frame="kranox" className="editor editor--solo">
      <div className="form-grid">
        <TextInput
          id="site-crew-name"
          label={f.crewName}
          value={value.crewName ?? ''}
          onChange={(v) => setValue({ ...value, crewName: v })}
        />
        <TextInput
          id="site-email"
          label={f.contactEmail}
          type="email"
          value={value.contactEmail}
          onChange={(v) => setValue({ ...value, contactEmail: v.trim() })}
        />
        <TextInput
          id="site-hold"
          label={f.holdSeconds}
          hint={f.holdSecondsHint}
          type="number"
          min={1}
          max={10}
          value={String(value.holdSeconds ?? 3)}
          onChange={(v) => setValue({ ...value, holdSeconds: v ? Math.min(10, Math.max(1, Number(v))) : undefined })}
        />
        <TextInput
          id="site-audio"
          label={f.introAudio}
          hint={f.introAudioHint}
          value={value.introAudio ?? ''}
          onChange={(v) => setValue({ ...value, introAudio: v.trim() || null })}
        />
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <div className="editor__actions">
        <Button tone="signal" onClick={() => void save()} disabled={busy}>
          {busy ? t.admin.saving : t.admin.save}
        </Button>
      </div>
    </Panel>
  )
}
