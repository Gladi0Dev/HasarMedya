import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

/** Vite plugin: lets the admin panel save to public/content/ during `npm run dev`. */
export declare function contentWriter(): Plugin

export declare function handleContentWrite(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  options: { root: string; url?: string }
): Promise<void>

export declare function handleMediaWrite(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  options: { root: string; url?: string }
): Promise<void>
