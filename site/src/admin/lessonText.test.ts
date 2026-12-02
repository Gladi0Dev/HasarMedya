import { describe, expect, it } from 'vitest'
import { insertImageLine } from './lessonText'
import { parseBody } from '../pages/academy/LessonBody'

describe('insertImageLine', () => {
  it('adds the line to empty text', () => {
    expect(insertImageLine('', 0, 'media/academy/a.webp')).toEqual({ text: '![](media/academy/a.webp)', cursor: 25 })
  })

  it('puts the image between blank lines in the middle of a paragraph', () => {
    const r = insertImageLine('First part. Second part.', 12, 'https://x.test/a.png')
    expect(r.text).toBe('First part. \n\n![](https://x.test/a.png)\n\nSecond part.')
    // LessonBody sees a paragraph, an image and a paragraph.
    expect(parseBody(r.text, '/').map((b) => b.kind)).toEqual(['p', 'img', 'p'])
  })

  it('does not add extra blank lines when they are already there', () => {
    const r = insertImageLine('One\n\nTwo', 5, 'media/a.png')
    expect(r.text).toBe('One\n\n![](media/a.png)\n\nTwo')
  })

  it('tops up a single newline and clamps a cursor past the end', () => {
    expect(insertImageLine('One\n', 4, 'media/a.png').text).toBe('One\n\n![](media/a.png)')
    expect(insertImageLine('One', 99, 'media/a.png').text).toBe('One\n\n![](media/a.png)')
  })

  it('reports the cursor right after the inserted line', () => {
    const r = insertImageLine('A B', 1, 'media/a.png')
    expect(r.text.slice(0, r.cursor).endsWith('![](media/a.png)')).toBe(true)
  })
})
