import { type AnchorHTMLAttributes, type ReactNode, useSyncExternalStore } from 'react'

// A minimal hash router. Hash URLs (#/forum) work on GitHub Pages without
// server-side rewrite rules, which a static host cannot provide.

function currentPath(): string {
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return '/'
  return hash.startsWith('/') ? hash : `/${hash}`
}

function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => '/')
}

export function navigate(to: string): void {
  window.location.hash = to
}

/** Matches `/forum/thread/:id` style patterns. Returns the params, or null. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean)
  const s = path.split('?')[0].split('/').filter(Boolean)
  if (p.length !== s.length) return null

  const params: Record<string, string> = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i])
    else if (p[i] !== s[i]) return null
  }
  return params
}

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string
  children: ReactNode
}

export function Link({ to, children, ...rest }: LinkProps) {
  return (
    <a href={`#${to}`} {...rest}>
      {children}
    </a>
  )
}
