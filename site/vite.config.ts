import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { contentWriter } from './scripts/content-writer.mjs'
import { evaChat } from './scripts/eva-chat.mjs'

// `base: './'` keeps every asset path relative, so the built site works on
// GitHub Pages under any repository name (https://<kullanici>.github.io/<repo>/).
export default defineConfig(({ mode }) => ({
  base: './',
  // `vite --mode demo` always opens the demo, even when .env holds Supabase settings:
  // an empty URL makes the site keep its data in the browser.
  define: mode === 'demo' ? { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('') } : {},
  // contentWriter: lets the admin panel save to public/content/ during `npm run dev`.
  // evaChat: E.V.A's AI answers at /__eva/chat; the Groq key is read from .env on the server only.
  plugins: [react(), contentWriter(), evaChat()],
  server: {
    // Saving a content file shouldn't reload the page you're editing on.
    watch: { ignored: ['**/public/content/**'] }
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 900
  }
}))
