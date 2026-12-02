import type { CSSProperties, ElementType, ReactNode } from 'react'
import { type AnimatedProp, Animated, Animator, cx } from '@arwes/react'

import { Frame, type FrameKind, type Tone } from './Frame'
import { trackGlow } from './glow'

interface PanelProps {
  frame?: Exclude<FrameKind, 'octagon' | 'octagon-small'>
  tone?: Tone
  as?: ElementType
  /** Hover state: frame brightens and a glow follows the cursor. */
  interactive?: boolean
  className?: string
  style?: CSSProperties
  /** ARIA role for the outer element, e.g. "alert". */
  role?: string
  children: ReactNode
}

// Content eases in from 6px below while it fades. Short distance, smooth curve.
const enter: AnimatedProp = ['fade', ['y', 6, 0, 0, 'outCubic']]

/**
 * Arwes frame + content. Each panel opens its own Animator node; the page-level
 * "stagger" manager mounts panels one after another.
 */
export function Panel(props: PanelProps) {
  const { frame = 'corners', tone = 'phosphor', as: Tag = 'div', interactive, className, style, role, children } = props

  return (
    <Animator>
      <Tag
        className={cx('panel', `panel--${frame}`, interactive && 'is-interactive', className)}
        style={style}
        role={role}
        onPointerMove={interactive ? trackGlow : undefined}
      >
        <Frame kind={frame} tone={tone} />
        {interactive && <span className="glow" aria-hidden="true" />}
        <Animated className="panel__body" animated={enter}>
          {children}
        </Animated>
      </Tag>
    </Animator>
  )
}
