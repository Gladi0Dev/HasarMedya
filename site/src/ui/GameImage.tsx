import { useEffect, useMemo, useState } from 'react'
import { cx } from '@arwes/react'

import type { Game } from '../content/types'

/** Steam's public store covers. Two hosts, newest layout first. */
export function steamCovers(appId: number): string[] {
  return [
    `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
    `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`
  ]
}

export function coverCandidates(game: Pick<Game, 'image' | 'steamAppId'>): string[] {
  const list: string[] = []
  // The Steam capsule carries the game's logo, so it goes first; the stored image is the fallback.
  if (game.steamAppId) list.push(...steamCovers(game.steamAppId))
  if (game.image) list.push(game.image)
  return [...new Set(list)]
}

/** Steam capsules have the title on them already. */
const isSteamCover = (src: string) => /steamstatic\.com|steamcdn/i.test(src)

interface GameImageProps {
  game: Pick<Game, 'name' | 'image' | 'steamAppId'>
  className?: string
  /** Text shown on the placeholder when no cover loads. */
  noFeed?: string
  /** Print the name over art that has no title on it. Turn off where the cover is tiny or hidden from readers. */
  titleOverlay?: boolean
  /** Load right away instead of when scrolled into view: for covers inside panels that open on hover, where lazy loading only starts once the panel is open. */
  eager?: boolean
}

/**
 * Tries each cover URL in turn. When none loads, shows a "no feed" plate
 * with the game's initials instead of a broken image.
 */
export function GameImage({ game, className, noFeed = 'No feed', titleOverlay = true, eager = false }: GameImageProps) {
  const candidates = useMemo(() => coverCandidates(game), [game.image, game.steamAppId])
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setIndex(0)
    setLoaded(false)
  }, [candidates.join('|')])

  const src = candidates[index]
  const showTitle = titleOverlay && loaded && !!src && !isSteamCover(src) && !!game.name.trim()
  const initials = game.name
    .split(/[\s:]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toUpperCase()

  return (
    <div className={cx('cover', loaded && 'is-loaded', !src && 'is-empty', className)}>
      {src ? (
        <img
          key={src}
          src={src}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setIndex((i) => i + 1)}
        />
      ) : (
        <span className="cover__plate" aria-hidden="true">
          <span className="cover__initials">{initials}</span>
          <span className="cover__nofeed">{noFeed}</span>
        </span>
      )}
      {showTitle && (
        // Decorative: the name is already in the text next to the cover.
        <span className="cover__title" aria-hidden="true">
          {game.name}
        </span>
      )}
    </div>
  )
}
