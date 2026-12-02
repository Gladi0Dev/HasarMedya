import { describe, expect, it } from 'vitest'
import { parseBody, resolveImageSrc } from './LessonBody'

const BASE = '/'

describe('resolveImageSrc', () => {
  it('accepts https and site-relative paths', () => {
    expect(resolveImageSrc('https://example.com/a.webp', BASE)).toBe('https://example.com/a.webp')
    expect(resolveImageSrc('media/academy/a.webp', BASE)).toBe('/media/academy/a.webp')
    expect(resolveImageSrc('/media/academy/a.webp', BASE)).toBe('/media/academy/a.webp')
  })

  it('joins the base url with or without a trailing slash', () => {
    expect(resolveImageSrc('media/a.webp', '/site/')).toBe('/site/media/a.webp')
    expect(resolveImageSrc('media/a.webp', '/site')).toBe('/site/media/a.webp')
    expect(resolveImageSrc('media/a.webp', './')).toBe('./media/a.webp')
  })

  it('rejects unsafe addresses', () => {
    for (const bad of [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:image/png;base64,AAAA',
      'http://example.com/a.png',
      '//example.com/a.png',
      '../secret.png',
      'media/../../a.png',
      '/media/../a.png',
      'ftp://x/a.png',
      '\\host\a.png',
      ''
    ]) {
      expect(resolveImageSrc(bad, BASE), bad).toBeNull()
    }
  })
})

describe('parseBody', () => {
  it('turns a lone image line into an img block', () => {
    expect(parseBody('One\n\n![A room](media/academy/lesson-room.webp)\n\nTwo', BASE)).toEqual([
      { kind: 'p', text: 'One' },
      { kind: 'img', src: '/media/academy/lesson-room.webp', alt: 'A room' },
      { kind: 'p', text: 'Two' }
    ])
  })

  it('allows an empty alt text', () => {
    expect(parseBody('![](https://example.com/a.webp)', BASE)).toEqual([
      { kind: 'img', src: 'https://example.com/a.webp', alt: '' }
    ])
  })

  it('keeps rejected addresses as plain paragraph text', () => {
    for (const bad of [
      '![x](javascript:alert(1))',
      '![x](data:image/png;base64,AAAA)',
      '![x](http://example.com/a.png)',
      '![x](../a.png)'
    ]) {
      expect(parseBody(bad, BASE), bad).toEqual([{ kind: 'p', text: bad }])
    }
  })

  it('does not make an image out of one inside a paragraph', () => {
    const text = 'See ![x](media/a.webp) here'
    expect(parseBody(text, BASE)).toEqual([{ kind: 'p', text }])
    expect(parseBody('Line one\n![x](media/a.webp)', BASE)).toEqual([
      { kind: 'p', text: 'Line one' },
      { kind: 'img', src: '/media/a.webp', alt: 'x' }
    ])
  })

  it('still splits paragraphs and lists', () => {
    expect(parseBody('A\nB\n\nIntro:\n- one\n- two\n\nEnd', BASE)).toEqual([
      { kind: 'p', text: 'A B' },
      { kind: 'p', text: 'Intro:' },
      { kind: 'ul', items: ['one', 'two'] },
      { kind: 'p', text: 'End' }
    ])
  })

  it('ends a list when an image follows it', () => {
    expect(parseBody('- a\n![x](media/a.webp)', BASE)).toEqual([
      { kind: 'ul', items: ['a'] },
      { kind: 'img', src: '/media/a.webp', alt: 'x' }
    ])
  })
})
