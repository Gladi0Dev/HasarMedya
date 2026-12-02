import { useRef, useState } from 'react'
import { cx } from '@arwes/react'

import { BANNERS, bannerUrl } from '../config/banners'
import { forumApi } from '../features/forum/api'
import { errorText } from '../features/forum/hooks'
import type { Profile } from '../features/forum/types'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'

/** Thumbnail grid for picking a profile background. A radio group: arrow keys move, Space picks. */
export function BannerPicker({ me }: { me: Profile }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const options: Array<string | null> = [...BANNERS, null]
  const current = me.banner && BANNERS.includes(me.banner as (typeof BANNERS)[number]) ? me.banner : null
  const activeIndex = Math.max(options.indexOf(current), 0)

  const choose = async (key: string | null) => {
    if (busy || key === current) return
    setBusy(true)
    try {
      await forumApi.setBanner(key)
      showToast(t.banners.saved)
    } catch (err) {
      showToast(errorText(t, err), 'error')
    }
    setBusy(false)
  }

  const onKey = (e: React.KeyboardEvent, index: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + options.length) % options.length
    refs.current[next]?.focus()
    void choose(options[next])
  }

  return (
    <div className="banner-picker">
      <h4 className="banner-picker__title" id="banner-picker-title">
        {t.banners.title}
      </h4>
      <p className="crew-section__note">{t.banners.hint}</p>
      <div className="banner-picker__grid" role="radiogroup" aria-labelledby="banner-picker-title" aria-busy={busy}>
        {options.map((key, i) => {
          const name = key ? (t.banners.names[key] ?? key) : t.banners.none
          const on = key === current
          return (
            <button
              key={key ?? 'none'}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={name}
              tabIndex={i === activeIndex ? 0 : -1}
              disabled={busy}
              className={cx('banner-opt', on && 'is-on', !key && 'banner-opt--none')}
              onClick={() => void choose(key)}
              onKeyDown={(e) => onKey(e, i)}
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
    </div>
  )
}
