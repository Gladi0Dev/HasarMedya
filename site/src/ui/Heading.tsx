import type { ReactNode } from 'react'
import { Animator, BleepsOnAnimator, Text, cx } from '@arwes/react'

import type { SoundName } from '../config/sounds'

interface HeadingProps {
  level?: 1 | 2 | 3
  className?: string
  id?: string
  children: string
}

/**
 * Page titles decode in (Arwes "decipher") with one short, non-looping blip.
 * Section titles type in left to right, which reads calmer on long pages.
 */
export function Heading({ level = 2, className, id, children }: HeadingProps) {
  const Tag = `h${level}` as 'h1'
  return (
    <Animator duration={level === 1 ? { enter: 0.7 } : { enter: 0.5 }}>
      {level === 1 && <BleepsOnAnimator<SoundName> transitions={{ entering: 'type' }} />}
      <Text
        as={Tag}
        id={id}
        manager={level === 1 ? 'decipher' : 'sequence'}
        easing="outSine"
        className={cx('heading', `heading--${level}`, className)}
      >
        {children}
      </Text>
    </Animator>
  )
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="lead">{children}</p>
}
