import { useState } from 'react'
import { cx } from '@arwes/react'

interface AvatarProps {
  name: string
  url?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/** Discord avatar when there is one, otherwise the first letter of the name. */
export function Avatar({ name, url, size = 'md', className }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase() ?? '?'

  return (
    <span className={cx('avatar', `avatar--${size}`, className)} aria-hidden="true">
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="avatar__initial">{initial}</span>
      )}
    </span>
  )
}
