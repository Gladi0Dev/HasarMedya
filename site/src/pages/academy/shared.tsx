import type { CSSProperties, ReactNode } from 'react'
import { cx } from '@arwes/react'

import { academyApi } from '../../features/academy/api'
import { type Course, coverSrc } from '../../features/academy/types'
import { useT } from '../../i18n'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Panel'
import '../../styles/academy.css'

export function AcademyDemoNotice() {
  const t = useT()
  if (academyApi.mode !== 'demo') return null
  return (
    <Panel frame="corners" tone="amber" className="demo-notice">
      <p>
        <strong>{t.academy.demoTitle}</strong> {t.academy.demoBody}
      </p>
    </Panel>
  )
}

export function AcademyOffline({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <Panel frame="corners" tone="amber" className="demo-notice" role="alert">
      <p>
        <strong>{t.academy.offlineTitle}</strong> {t.academy.loadFailed}
      </p>
      <Button size="small" onClick={onRetry}>
        {t.content.retry}
      </Button>
    </Panel>
  )
}

export function Loading() {
  const t = useT()
  return (
    <p className="loading" role="status">
      {t.content.loading}
    </p>
  )
}

export function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  const ratio = total > 0 ? Math.min(1, done / total) : 0
  return (
    <div
      className={cx('acad-bar', ratio >= 1 && 'is-full')}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <span style={{ transform: `scaleX(${ratio})` }} />
    </div>
  )
}

export function CourseMeta({ course, children }: { course: Course; children?: ReactNode }) {
  const t = useT()
  return (
    <p className="acad-meta">
      <span className={cx('tag', 'acad-level', `acad-level--${course.level}`)}>{t.academy.levels[course.level]}</span>
      <span>{t.academy.by(course.instructor.name)}</span>
      <span>{t.academy.lessons(course.lessonCount)}</span>
      <span>{t.academy.minutes(course.minutes)}</span>
      {children}
    </p>
  )
}

/** Inline style that feeds the `.has-banner` rules (styles/banners.css) with a cover; undefined without a usable cover. */
export function coverStyle(value: string | null | undefined): CSSProperties | undefined {
  const src = coverSrc(value)
  return src ? ({ '--banner': `url("${src}")` } as CSSProperties) : undefined
}

/** A decorative 16:9 cover picture (dark fade at the bottom); nothing without a usable cover. */
export function CoverImage({ cover, className }: { cover: string | null | undefined; className?: string }) {
  const src = coverSrc(cover)
  if (!src) return null
  return (
    <div className={cx('cover-img', className)} aria-hidden="true">
      <img src={src} alt="" loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.display = 'none')} />
    </div>
  )
}
