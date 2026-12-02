import { Component, type ErrorInfo, type ReactNode } from 'react'

import { useT } from '../i18n'
import { navigate } from '../lib/router'
import '../styles/system.css'
import { Button } from './Button'
import { isChunkLoadError } from './chunkError'
import { Heading, Lead } from './Heading'
import { Panel } from './Panel'

function Fallback({ error, reset }: { error: unknown; reset: () => void }) {
  const t = useT()
  const stale = isChunkLoadError(error)
  const text = t.errors
  return (
    <div className="container page page--narrow">
      <Panel frame="corners" tone={stale ? 'amber' : 'signal'} className="crash" role="alert">
        <Heading level={1}>{stale ? text.staleTitle : text.title}</Heading>
        <Lead>{stale ? text.staleBody : text.body}</Lead>
        <div className="row-actions">
          <Button tone="signal" onClick={() => window.location.reload()}>
            {stale ? text.staleReload : text.reload}
          </Button>
          {!stale && (
            <Button
              onClick={() => {
                navigate('/')
                reset()
              }}
            >
              {text.home}
            </Button>
          )}
        </div>
      </Panel>
    </div>
  )
}

interface Props {
  children: ReactNode
  /** When this changes (the route), a shown error is cleared so the next page gets a fresh try. */
  resetKey?: string
}

interface State {
  error: unknown
  failed: boolean
}

/** Keeps one page's crash from leaving the whole site blank. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, failed: false }

  static getDerivedStateFromError(error: unknown): State {
    return { error, failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Page crashed:', error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    // A lazy part that failed to load stays failed until reload, so only ordinary errors are retried on navigation.
    if (this.state.failed && prev.resetKey !== this.props.resetKey && !isChunkLoadError(this.state.error)) this.reset()
  }

  reset = () => this.setState({ error: null, failed: false })

  render() {
    if (this.state.failed) return <Fallback error={this.state.error} reset={this.reset} />
    return this.props.children
  }
}
