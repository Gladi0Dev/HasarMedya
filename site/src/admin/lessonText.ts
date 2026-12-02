/**
 * Puts an image line `![](src)` into lesson text at the cursor. The line always stands alone,
 * between blank lines, which is how LessonBody recognises an image.
 * Returns the new text and where the cursor should go (just after the line).
 */
export function insertImageLine(text: string, at: number, src: string, alt = ''): { text: string; cursor: number } {
  const pos = Math.min(Math.max(at, 0), text.length)
  const before = text.slice(0, pos)
  const after = text.slice(pos)
  const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const tail = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
  const line = `![${alt}](${src})`
  const head = before + lead + line
  return { text: head + tail + after, cursor: head.length }
}
