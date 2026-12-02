import { useId, useState } from 'react'

import { forumApi } from '../features/forum/api'
import { errorText } from '../features/forum/hooks'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'

/** "Change username" under the identity card: a text button that opens a small form. */
export function RenameUsername({ current }: { current: string }) {
  const t = useT()
  const r = t.crew.rename
  const id = useId()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(current)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        className="text-button"
        onClick={() => {
          setValue(current)
          setError(null)
          setOpen(true)
        }}
      >
        {r.open}
      </button>
    )
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await forumApi.renameMe(value)
      showToast(r.done(value.trim()))
      setOpen(false)
    } catch (err) {
      setError(errorText(t, err))
    }
    setBusy(false)
  }

  return (
    <form
      className="rename"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <label className="setting__label" htmlFor={`${id}-name`}>
        {r.label}
      </label>
      <input
        id={`${id}-name`}
        className="input"
        value={value}
        maxLength={24}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={`${id}-hint`}
        aria-invalid={error ? true : undefined}
        onChange={(e) => setValue(e.target.value)}
      />
      <p id={`${id}-hint`} className="crew-section__note">
        {r.hint}
      </p>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <span className="inline-confirm__actions">
        <Button size="small" type="submit" disabled={busy}>
          {r.save}
        </Button>
        <button type="button" className="text-button" onClick={() => setOpen(false)}>
          {t.forum.cancel}
        </button>
      </span>
    </form>
  )
}
