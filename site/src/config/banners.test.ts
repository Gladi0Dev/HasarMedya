import { describe, expect, it } from 'vitest'

import { BANNERS, backgroundUrl, bannerStyle, bannerUrl, isBannerKey } from './banners'

describe('banners', () => {
  it('knows every ready-made key and nothing else', () => {
    for (const key of BANNERS) expect(isBannerKey(key)).toBe(true)
    expect(isBannerKey('nope')).toBe(false)
    expect(isBannerKey('')).toBe(false)
    expect(isBannerKey(null)).toBe(false)
    expect(isBannerKey(3)).toBe(false)
  })

  it('resolves an address under the base path', () => {
    expect(bannerUrl('studio')).toBe(`${import.meta.env.BASE_URL}media/banners/studio.webp`)
    expect(bannerUrl('nope')).toBeUndefined()
    expect(bannerUrl(undefined)).toBeUndefined()
    expect(bannerUrl('../x')).toBeUndefined()
  })

  it('takes a key or a safe address for the background', () => {
    expect(backgroundUrl('booth')).toBe(bannerUrl('booth'))
    expect(backgroundUrl(' https://example.com/a.jpg ')).toBe('https://example.com/a.jpg')
    expect(backgroundUrl('media/crew/a.webp')).toBe('media/crew/a.webp')
    expect(backgroundUrl('')).toBeUndefined()
    expect(backgroundUrl('a.jpg"); color: red')).toBeUndefined()
    expect(backgroundUrl('a(b).jpg')).toBeUndefined()
    expect(backgroundUrl('a\\b.jpg')).toBeUndefined()
  })

  it('builds the CSS variable only when there is a picture', () => {
    expect(bannerStyle('nebula')).toEqual({ '--banner': `url("${bannerUrl('nebula')}")` })
    expect(bannerStyle(undefined)).toBeUndefined()
    expect(bannerStyle('a b')).toBeUndefined()
  })
})
