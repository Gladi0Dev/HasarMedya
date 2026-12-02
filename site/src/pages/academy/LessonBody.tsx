import { Fragment, useState } from 'react'
import { useI18n } from '../../i18n'

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'img'; src: string; alt: string }

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^()\s]+)\)$/

/**
 * Accepts https:// addresses and site-relative paths (media/x.webp or /media/x.webp).
 * Anything else (http:, data:, javascript:, //host, "..") returns null.
 */
export function resolveImageSrc(raw: string, baseUrl: string): string | null {
  if (/^https:\/\/[^/\s]/i.test(raw)) return raw
  const path = raw.replace(/^\//, '')
  if (!/^[\w][\w./%-]*$/.test(path) || path.split('/').some((seg) => seg === '..' || seg === '.')) return null
  return (baseUrl.endsWith('/') ? baseUrl : baseUrl + '/') + path
}

function imageBlock(line: string, baseUrl: string): Block | null {
  const m = IMAGE_LINE.exec(line)
  if (!m) return null
  const src = resolveImageSrc(m[2], baseUrl)
  return src ? { kind: 'img', src, alt: m[1].trim() } : null
}

/** Splits plain lesson text into paragraphs, lists and images. Nothing is rendered as HTML. */
export function parseBody(body: string, baseUrl: string = import.meta.env.BASE_URL): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  let list: string[] = []

  const flushPara = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
    para = []
  }
  const flushList = () => {
    if (list.length) blocks.push({ kind: 'ul', items: list })
    list = []
  }

  for (const raw of body.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      flushPara()
      flushList()
    } else if (imageBlock(line, baseUrl)) {
      flushPara()
      flushList()
      blocks.push(imageBlock(line, baseUrl)!)
    } else if (line.startsWith('- ')) {
      flushPara()
      list.push(line.slice(2).trim())
    } else {
      flushList()
      para.push(line)
    }
  }
  flushPara()
  flushList()
  return blocks
}

function LessonImage({ src, alt }: { src: string; alt: string }) {
  const { t } = useI18n()
  const [failed, setFailed] = useState(false)
  if (failed) return <p className="acad-figure acad-figure--missing">{t.academy.lesson.imageMissing}</p>
  return (
    <figure className="acad-figure">
      <img loading="lazy" decoding="async" alt={alt} src={src} onError={() => setFailed(true)} />
      {alt && <figcaption>{alt}</figcaption>}
    </figure>
  )
}

export function LessonBody({ body }: { body: string }) {
  return (
    <div className="acad-prose">
      {parseBody(body).map((b, i) => (
        <Fragment key={i}>
          {b.kind === 'p' ? (
            <p>{b.text}</p>
          ) : b.kind === 'img' ? (
            <LessonImage src={b.src} alt={b.alt} />
          ) : (
            <ul>
              {b.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          )}
        </Fragment>
      ))}
    </div>
  )
}
