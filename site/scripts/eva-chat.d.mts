import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

/** Vite plugin: E.V.A's AI answers at /__eva/chat during `npm run dev`. */
export declare function evaChat(): Plugin

export declare function evaEnv(env: Record<string, string | undefined>): {
  apiKey: string
  baseUrl?: string
  model?: string
  effort: string
}

export declare function handleEvaChat(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  options: {
    config: ReturnType<typeof evaEnv>
    limiter: { take(key: string): boolean }
    fetchImpl?: typeof fetch
    log?: (message: string) => void
  }
): Promise<void>
