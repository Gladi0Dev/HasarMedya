import { type ReactNode, useState } from 'react'
import { cx } from '@arwes/react'

import { MAX_BYTES, type MediaFolder, MediaError, type MediaKind, acceptFor, canUpload, uploadMedia } from '../content/media'
import { ContentSaveError, contentMode } from '../content/store'
import type { ContentKey, Text } from '../content/types'
import { useT } from '../i18n'
import type { Messages } from '../i18n/en'
import { Button } from '../ui/Button'

interface FieldProps {
  id: string
  label: string
  hint?: string
  children: ReactNode
  className?: string
}

export function Field({ id, label, hint, children, className }: FieldProps) {
  return (
    <div className={cx('afield', className)}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {children}
      {hint && (
        <p className="afield__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  )
}

interface TextInputProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  type?: 'text' | 'email' | 'url' | 'number' | 'password'
  placeholder?: string
  className?: string
  /** id of a <datalist> with suggestions. */
  list?: string
  min?: number
  max?: number
}

export function TextInput({ id, label, value, onChange, hint, type = 'text', placeholder, className, list, min, max }: TextInputProps) {
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        list={list}
        min={min}
        max={max}
        autoComplete="off"
        spellCheck={type === 'text'}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

interface BilingualProps {
  id: string
  label: string
  value: Text | undefined
  onChange: (value: Text) => void
  multiline?: boolean
  hint?: string
}

/** English and Turkish side by side. English is required; Turkish falls back to it when empty. */
export function Bilingual({ id, label, value, onChange, multiline, hint }: BilingualProps) {
  const t = useT()
  const v = value ?? { en: '' }
  const update = (lang: 'en' | 'tr', text: string) => {
    const next: Text = { ...v, [lang]: text }
    if (!next.tr) delete next.tr
    onChange(next)
  }
  const Input = multiline ? 'textarea' : 'input'
  return (
    <fieldset className="bilingual">
      <legend className="field__label">{label}</legend>
      <div className="bilingual__row">
        {(['en', 'tr'] as const).map((lang) => (
          <div key={lang} className="bilingual__col">
            <label htmlFor={`${id}-${lang}`} className="bilingual__lang">
              {lang === 'en' ? t.admin.english : t.admin.turkish}
            </label>
            <Input
              id={`${id}-${lang}`}
              lang={lang}
              className={cx('input', multiline && 'textarea textarea--short')}
              value={v[lang] ?? ''}
              placeholder={lang === 'tr' ? v.en : undefined}
              onChange={(e) => update(lang, e.target.value)}
            />
          </div>
        ))}
      </div>
      {hint && <p className="afield__hint">{hint}</p>}
    </fieldset>
  )
}

interface ChipsProps<T extends string | number> {
  legend: string
  options: Array<{ value: T; label: string }>
  selected: T[]
  onChange: (next: T[]) => void
  /** Single choice instead of many. */
  single?: boolean
}

export function Chips<T extends string | number>({ legend, options, selected, onChange, single }: ChipsProps<T>) {
  return (
    <fieldset className="chipset">
      <legend className="field__label">{legend}</legend>
      <div className="chipset__row">
        {options.map((o) => {
          const on = selected.includes(o.value)
          return (
            <button
              key={String(o.value)}
              type="button"
              className={cx('chip-btn', on && 'is-on')}
              aria-pressed={on}
              onClick={() => {
                if (single) onChange([o.value])
                else onChange(on ? selected.filter((v) => v !== o.value) : [...selected, o.value])
              }}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Inline two-step confirmation; the platform has no confirm() dialog. */
export function ConfirmButton({
  label,
  question,
  yes,
  no,
  onConfirm,
  confirming,
  setConfirming
}: {
  label: string
  question: string
  yes: string
  no: string
  onConfirm: () => void
  confirming: boolean
  setConfirming: (on: boolean) => void
}) {
  if (!confirming) {
    return (
      <button type="button" className="text-button text-button--danger" onClick={() => setConfirming(true)}>
        {label}
      </button>
    )
  }
  return (
    <span className="inline-confirm" role="group" aria-label={label}>
      <span>{question}</span>
      <button type="button" className="text-button text-button--danger" onClick={onConfirm}>
        {yes}
      </button>
      <button type="button" className="text-button" onClick={() => setConfirming(false)}>
        {no}
      </button>
    </span>
  )
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function uniqueId(base: string, taken: Set<string>): string {
  const root = slugify(base) || 'item'
  let id = root
  for (let n = 2; taken.has(id); n++) id = `${root}-${n}`
  return id
}

/** A failed save, in words. */
export function saveErrorText(t: Messages, err: unknown): string {
  const code = err instanceof ContentSaveError ? err.code : 'failed'
  return t.admin.saveErrors[code]
}

/** What a successful save means in this mode. */
export function savedText(t: Messages, key: ContentKey): string {
  return contentMode === 'live' ? t.admin.savedLive : t.admin.savedLocal(`public/content/${key}.json`)
}

/** A value to copy somewhere else (a URL, a line of SQL), with a copy button. */
export function CopyRow({ id, value }: { id: string; value: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: select the text so it can be copied by hand.
      const el = document.getElementById(id)
      if (el) window.getSelection()?.selectAllChildren(el)
    }
  }

  return (
    <div className="copy-row">
      <code id={id}>{value}</code>
      <Button size="small" onClick={() => void copy()}>
        {copied ? t.admin.copied : t.admin.copy}
      </Button>
    </div>
  )
}

/** Saves a text file in the visitor's browser. */
export function downloadFile(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** An address field with an upload button: uploads go to Supabase Storage (live) or public/media/ (local). */
export function MediaInput({
  id,
  label,
  hint,
  kind,
  folder,
  value,
  onChange
}: {
  id: string
  label: string
  hint?: string
  kind: MediaKind
  folder: MediaFolder
  value: string
  onChange: (value: string) => void
}) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadMedia(file, folder, kind))
    } catch (err) {
      const code = err instanceof MediaError ? err.code : 'failed'
      setError(t.admin.media.errors[code](kind === 'audio' ? MAX_BYTES.audio : MAX_BYTES.image))
    }
    setBusy(false)
  }

  return (
    <div className="media-input">
      <TextInput id={id} label={label} hint={hint} value={value} onChange={(v) => onChange(v.trim())} />
      <div className="media-input__row">
        {canUpload && (
          <label className={cx('btn-file', busy && 'is-busy')}>
            <input
              type="file"
              accept={acceptFor(kind)}
              disabled={busy}
              onChange={(e) => {
                void upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            {busy ? t.admin.media.uploading : t.admin.media.upload[kind]}
          </label>
        )}
        {value && kind === 'audio' && <audio className="media-input__audio" controls preload="none" src={value} />}
        {value && kind === 'image' && <img className="media-input__image" src={value} alt="" />}
        {value && (
          <button type="button" className="text-button" onClick={() => onChange('')}>
            {t.admin.media.remove}
          </button>
        )}
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
