import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { Frame } from './Frame'
import { trackGlow } from './glow'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'signal' | 'phosphor' | 'amber'
  size?: 'normal' | 'small'
  /** In-app route (e.g. /forum). Renders an <a>. */
  to?: string
  /** External link. Renders an <a>. */
  href?: string
  children: ReactNode
}

export function Button(props: ButtonProps) {
  const { tone = 'phosphor', size = 'normal', to, href, className, children, onClick, ...rest } = props
  const bleeps = useBleeps<SoundName>()

  const classes = cx('btn', `btn--${tone}`, size === 'small' && 'btn--small', className)
  const inner = (
    <>
      <Frame kind={size === 'small' ? 'octagon-small' : 'octagon'} tone={tone} />
      <span className="glow" aria-hidden="true" />
      <span className="btn__content">{children}</span>
    </>
  )
  const common = {
    className: classes,
    onPointerMove: trackGlow,
    onMouseEnter: () => bleeps.hover?.play()
  }

  if (to !== undefined || href !== undefined) {
    const external = href !== undefined && !href.startsWith('mailto:')
    return (
      <a
        {...common}
        href={to !== undefined ? `#${to}` : href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}
        onClick={() => bleeps.click?.play()}
      >
        {inner}
      </a>
    )
  }

  return (
    <button
      type="button"
      {...rest}
      {...common}
      onClick={(event) => {
        bleeps.click?.play()
        onClick?.(event)
      }}
    >
      {inner}
    </button>
  )
}
