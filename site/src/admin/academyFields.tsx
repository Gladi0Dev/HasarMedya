import { useState } from 'react'
import { cx } from '@arwes/react'

import { BANNERS, bannerUrl } from '../config/banners'
import { MAX_BYTES, MediaError, acceptFor, canUpload, uploadMedia } from '../content/media'
import { type Localized, coverSrc } from '../features/academy/types'
import { useT } from '../i18n'
import { TextInput } from './fields'

interface PairProps {
  id: string
  legend: string
  value: Localized
  onChange: (value: Localized) => void
  multiline?: boolean
  hint?: string
  maxLength?: number
}

/** Turkish and English side by side; the academy keeps both for every text. */
export function Pair({ id, legend, value, onChange, multiline, hint, maxLength }: PairProps) {
  const t = useT()
  const Input = multiline ? 'textarea' : 'input'
  return (
    <fieldset className="bilingual">
      <legend className="field__label">{legend}</legend>
      <div className="bilingual__row">
        {(['tr', 'en'] as const).map((lang) => (
          <div key={lang} className="bilingual__col">
            <label htmlFor={`${id}-${lang}`} className="bilingual__lang">
              {lang === 'tr' ? t.admin.turkish : t.admin.english}
            </label>
            <Input
              id={`${id}-${lang}`}
              lang={lang}
              className={cx('input', multiline && 'textarea textarea--short')}
              value={value[lang]}
              maxLength={maxLength}
              aria-describedby={hint ? `${id}-hint` : undefined}
              onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
            />
          </div>
        ))}
      </div>
      {hint && (
        <p className="afield__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </fieldset>
  )
}

interface CoverFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** Extra line under the hint, e.g. what a lesson shows without a cover. */
  note?: string
}

/**
 * Picks a cover: a ready-made picture, an upload or a pasted address, with a preview and a way to remove it.
 * The value is what the academy stores (see isValidCover in features/academy/types.ts).
 */
export function CoverField({ id, value, onChange, note }: CoverFieldProps) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = coverSrc(value)
  const options: Array<string | null> = [...BANNERS, null]
  const current = value.trim()

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadMedia(file, 'academy', 'image'))
    } catch (err) {
      const code = err instanceof MediaError ? err.code : 'failed'
      setError(t.admin.media.errors[code](MAX_BYTES.image))
    }
    setBusy(false)
  }

  return (
    <fieldset className="afield cover-field">
      <legend className="field__label">{t.covers.title}</legend>
      <p className="afield__hint">{t.covers.hint}</p>
      {note && <p className="afield__hint">{note}</p>}
      <div className="banner-picker__grid" role="radiogroup" aria-label={t.covers.presets}>
        {options.map((key) => {
          const name = key ? (t.banners.names[key] ?? key) : t.covers.none
          const on = key === null ? current === '' : current === key
          return (
            <button
              key={key ?? 'none'}
              type="button"
              role="radio"
              aria-checked={on}
              className={cx('banner-opt', on && 'is-on', !key && 'banner-opt--none')}
              onClick={() => onChange(key ?? '')}
            >
              <span className="banner-opt__thumb" style={key ? { backgroundImage: `url("${bannerUrl(key)}")` } : undefined} aria-hidden="true" />
              <span className="banner-opt__name">{name}</span>
            </button>
          )
        })}
      </div>
      <TextInput id={`${id}-address`} label={t.covers.address} hint={t.covers.addressHint} value={value} onChange={(v) => onChange(v.trim())} />
      <div className="media-input__row">
        {canUpload && (
          <label className={cx('btn-file', busy && 'is-busy')}>
            <input
              type="file"
              accept={acceptFor('image')}
              disabled={busy}
              onChange={(e) => {
                void upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            {busy ? t.admin.media.uploading : t.admin.media.upload.image}
          </label>
        )}
        {value && (
          <button type="button" className="text-button" onClick={() => onChange('')}>
            {t.admin.media.remove}
          </button>
        )}
      </div>
      {preview && (
        <figure className="cover-field__preview">
          <img src={preview} alt="" />
          <figcaption>{t.covers.preview}</figcaption>
        </figure>
      )}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
