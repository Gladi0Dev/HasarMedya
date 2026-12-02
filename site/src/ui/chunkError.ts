/**
 * True when an error means a lazily loaded part of the site could not be fetched. After a new deploy the
 * old file names are gone, so a page that was open before the update fails like this until it is reloaded.
 * Browsers word it differently: Chrome and Edge, Firefox, Safari, and Vite's own preload error.
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { name, message } = error as { name?: unknown; message?: unknown }
  if (name === 'ChunkLoadError') return true
  const text = typeof message === 'string' ? message : ''
  return (
    /Failed to fetch dynamically imported module/i.test(text) ||
    /error loading dynamically imported module/i.test(text) ||
    /Importing a module script failed/i.test(text) ||
    /Unable to preload CSS/i.test(text) ||
    /Loading (CSS )?chunk [\w-]+ failed/i.test(text)
  )
}
