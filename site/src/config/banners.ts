import type { CSSProperties } from 'react'

// Ready-made background photos (public/media/banners/<key>.webp, 1024x576).
// Instructors pick one for their profile; crew cards can use one or an upload.

export const BANNERS = ['studio', 'booth', 'console', 'nebula', 'corridor', 'waveform'] as const
export type BannerKey = (typeof BANNERS)[number]

export function isBannerKey(x: unknown): x is BannerKey {
  return typeof x === 'string' && (BANNERS as readonly string[]).includes(x)
}

/** The picture's address, resolved against the site's base path. Unknown key → undefined. */
export function bannerUrl(key: string | null | undefined): string | undefined {
  return isBannerKey(key) ? `${import.meta.env.BASE_URL}media/banners/${key}.webp` : undefined
}

/** A ready-made key or an uploaded file/address, as a CSS-safe address. Anything odd → undefined. */
export function backgroundUrl(value: string | null | undefined): string | undefined {
  const v = (value ?? '').trim()
  if (!v) return undefined
  if (isBannerKey(v)) return bannerUrl(v)
  // Characters that could break out of url("...") are refused.
  return /["'()\\\s<>]/.test(v) ? undefined : v
}

/** Inline style that feeds the `.has-banner` rules in styles/banners.css; undefined without a picture. */
export function bannerStyle(value: string | null | undefined): CSSProperties | undefined {
  const url = backgroundUrl(value)
  return url ? ({ '--banner': `url("${url}")` } as CSSProperties) : undefined
}
