import { useEffect, useRef } from 'react'
import {
  type FrameSettings,
  createFrame,
  createFrameCornersSettings,
  createFrameKranoxSettings,
  createFrameNefrexSettings,
  createFrameOctagonSettings,
  cx,
  useAnimator
} from '@arwes/react'

export type FrameKind = 'kranox' | 'corners' | 'nefrex' | 'octagon' | 'octagon-small'
export type Tone = 'phosphor' | 'signal' | 'amber'

function settingsFor(kind: FrameKind): FrameSettings {
  switch (kind) {
    case 'kranox':
      return createFrameKranoxSettings({ strokeWidth: 1.5, squareSize: 14, smallLineLength: 14, largeLineLength: 56 })
    case 'corners':
      return createFrameCornersSettings({ strokeWidth: 1, cornerLength: 14 })
    case 'nefrex':
      return createFrameNefrexSettings({ strokeWidth: 1, squareSize: 14, largeLineLength: 48 })
    case 'octagon':
      return createFrameOctagonSettings({ leftBottom: false, rightTop: false, squareSize: 10 })
    case 'octagon-small':
      return createFrameOctagonSettings({ leftBottom: false, rightTop: false, squareSize: 6 })
  }
}

interface FrameProps {
  kind: FrameKind
  tone?: Tone
  className?: string
}

/**
 * Arwes frame drawn into an SVG that fills the nearest positioned parent.
 *
 * Arwes' own <FrameBase> skips the first size report from its ResizeObserver,
 * so a panel whose content grows on the first frame keeps a stretched,
 * outdated outline. Here the frame is redrawn in place (no remount, no flicker)
 * whenever its box and its drawing disagree.
 *
 * Colors come from CSS (`.frame--phosphor` etc.) so hover states can animate them.
 */
export function Frame({ kind, tone = 'phosphor', className }: FrameProps) {
  const animator = useAnimator()
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return

    const frame = createFrame(svg, { ...settingsFor(kind), animator: animator?.node })

    let raf = 0
    const sync = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const box = svg.viewBox.baseVal
        if (box.width !== Math.floor(svg.clientWidth) || box.height !== Math.floor(svg.clientHeight)) {
          frame.render()
        }
      })
    }
    const observer = new ResizeObserver(sync)
    observer.observe(svg)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      frame.remove()
    }
  }, [animator, kind])

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className={cx('frame', `frame--${tone}`, className)}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
    />
  )
}
