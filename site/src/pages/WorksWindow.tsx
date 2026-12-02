import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Animated, Animator, cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { useContent } from '../content/store'
import { WORK_CATEGORIES, type Work, type WorkCategory, pick } from '../content/types'
import { useI18n, useT } from '../i18n'
import { usePreferences } from '../lib/preferences'
import { Frame } from '../ui/Frame'

// The last thing clicked that opens this window; the window grows out of it.
let origin: DOMRect | null = null
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element | null)?.closest?.('a[href="#/works"]')
      if (link) origin = link.getBoundingClientRect()
    },
    true
  )
}

interface WorksWindowProps {
  open: boolean
  onClose: () => void
}

/** "Our work": a window with one carousel per kind of work. Opened at #/works. */
export function WorksWindow({ open, onClose }: WorksWindowProps) {
  const t = useT()
  const { motion } = usePreferences()
  const bleeps = useBleeps<SoundName>()
  const content = useContent()
  const works = content?.works ?? []
  const [mounted, setMounted] = useState(open)
  const [entered, setEntered] = useState(false)
  const [filter, setFilter] = useState<WorkCategory | 'all'>('all')
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Featured first, then newest.
  const byCategory = useMemo(() => {
    const map = new Map<WorkCategory, Work[]>()
    for (const c of WORK_CATEGORIES) {
      const items = works
        .filter((w) => w.category === c)
        .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || (b.year ?? 0) - (a.year ?? 0))
      if (items.length) map.set(c, items)
    }
    return map
  }, [works])

  useEffect(() => {
    if (open) {
      setMounted(true)
      setFilter('all')
    }
  }, [open])

  // Grow from the button that opened it (FLIP), then let the frame and rows animate in.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const app = document.querySelector<HTMLElement>('.app')
    // A window reopened mid-close must not keep the old animation's end state.
    panel.getAnimations().forEach((a) => a.cancel())

    if (open) {
      bleeps.open?.play()
      if (app) app.inert = true
      document.documentElement.classList.add('has-window')
      const end = panel.getBoundingClientRect()
      const from = origin ?? new DOMRect(end.left + end.width / 2 - 60, end.top + end.height / 2 - 20, 120, 40)
      origin = null
      const anim = panel.animate(
        [
          {
            transform: `translate(${from.left - end.left}px, ${from.top - end.top}px) scale(${from.width / end.width}, ${from.height / end.height})`,
            opacity: 0.4
          },
          { transform: 'none', opacity: 1 }
        ],
        { duration: motion ? 520 : 1, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      )
      anim.onfinish = () => {
        setEntered(true)
        closeRef.current?.focus({ preventScroll: true })
      }
      return
    }

    // Closing: shrink and fade, then unmount.
    setEntered(false)
    bleeps.close?.play()
    const anim = panel.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(0.96, 0.02)', opacity: 0 }
      ],
      { duration: motion ? 260 : 1, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'forwards' }
    )
    anim.onfinish = () => {
      if (app) app.inert = false
      document.documentElement.classList.remove('has-window')
      setMounted(false)
    }
  }, [open, mounted])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Never leave the page locked if the window goes away mid-animation.
  useEffect(
    () => () => {
      const app = document.querySelector<HTMLElement>('.app')
      if (app) app.inert = false
      document.documentElement.classList.remove('has-window')
    },
    []
  )

  if (!mounted) return null

  const categories = [...byCategory.keys()]
  const shown = filter === 'all' ? categories : categories.filter((c) => c === filter)

  return (
    <div className="works-layer">
      <div className={cx('works-scrim', open && 'is-open')} onClick={onClose} aria-hidden="true" />
      <section ref={panelRef} className="works-window" role="dialog" aria-modal="true" aria-labelledby="works-title">
        <Animator root active={entered} combine manager="stagger" duration={{ enter: 0.4, exit: 0.2, stagger: 0.07 }}>
          <Animator>
            <Frame kind="nefrex" className="works-window__frame" />
          </Animator>
          <div className="works-window__inner">
            <header className="works-window__head">
              <div>
                <p className="works-window__label">
                  {content?.site.crewName ? `${content.site.crewName} · ` : ''}
                  {t.works.archive}
                </p>
                <h2 id="works-title" className="works-window__title">
                  {t.works.title}
                </h2>
                <p className="works-window__lead">{t.works.lead}</p>
              </div>
              <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} title={t.works.close}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span className="sr-only">{t.works.close}</span>
              </button>
            </header>

            {categories.length > 1 && (
              <div className="works-filter" role="group" aria-label={t.works.filter}>
                {(['all', ...categories] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={cx('works-filter__btn', filter === c && 'is-on')}
                    aria-pressed={filter === c}
                    onClick={() => {
                      setFilter(c)
                      bleeps.click?.play()
                    }}
                  >
                    {c === 'all' ? t.works.all : t.works.categories[c]}
                    <span className="works-filter__count">
                      {c === 'all' ? works.length : (byCategory.get(c)?.length ?? 0)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {shown.length === 0 ? (
              <p className="empty">{t.works.empty}</p>
            ) : (
              shown.map((c) => <WorksRow key={c} category={c} items={byCategory.get(c) ?? []} />)
            )}
          </div>
        </Animator>
      </section>
    </div>
  )
}

/** One kind of work as a carousel: scroll, swipe, or use the arrows. */
function WorksRow({ category, items }: { category: WorkCategory; items: Work[] }) {
  const t = useT()
  const bleeps = useBleeps<SoundName>()
  const trackRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = () => {
    const el = trackRef.current
    if (!el) return
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 })
  }

  useEffect(() => {
    measure()
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items.length])

  const scroll = (dir: 1 | -1) => {
    const el = trackRef.current
    if (!el) return
    bleeps.click?.play()
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  const id = `works-row-${category}`
  return (
    <Animator>
      <Animated as="section" className={cx('works-row', `works-row--${category}`)} aria-labelledby={id} animated={['fade', ['y', 12, 0]]}>
        <div className="works-row__head">
          <h3 id={id} className="works-row__title">
            {t.works.categories[category]}
            <span className="works-row__count">{items.length}</span>
          </h3>
          {!(edges.start && edges.end) && (
            <div className="works-row__nav">
              <button type="button" className="icon-btn" onClick={() => scroll(-1)} disabled={edges.start} title={t.works.prev}>
                <span aria-hidden="true">←</span>
                <span className="sr-only">{t.works.prev}</span>
              </button>
              <button type="button" className="icon-btn" onClick={() => scroll(1)} disabled={edges.end} title={t.works.next}>
                <span aria-hidden="true">→</span>
                <span className="sr-only">{t.works.next}</span>
              </button>
            </div>
          )}
        </div>
        <div ref={trackRef} className="works-row__track" onScroll={measure}>
          {items.map((w) => (
            <WorkCard key={w.id} work={w} />
          ))}
        </div>
      </Animated>
    </Animator>
  )
}

function WorkCard({ work }: { work: Work }) {
  const t = useT()
  const { locale } = useI18n()
  const [broken, setBroken] = useState(false)
  const title = pick(work.title, locale)
  const description = pick(work.description, locale)
  const initials = title
    .replace(/^[^:]*:\s*/, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <article className="work-card" tabIndex={0}>
      <div className="work-card__cover">
        {work.image && !broken ? (
          <img src={work.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        ) : (
          <span className="work-card__plate" aria-hidden="true">
            {initials}
          </span>
        )}
        {work.featured && <span className="work-card__star">{t.works.featured}</span>}
      </div>
      <div className="work-card__body">
        <p className="work-card__meta">
          {[t.works.categories[work.category], work.year].filter(Boolean).join(' · ')}
        </p>
        <h4 className="work-card__title">{title}</h4>
        <p className="work-card__credit">{pick(work.credit, locale)}</p>
        {description && <p className="work-card__desc">{description}</p>}
        {work.link && (
          <a className="work-card__link" href={work.link} target="_blank" rel="noreferrer">
            {t.works.view} <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </article>
  )
}
