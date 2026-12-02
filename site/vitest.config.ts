import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts on purpose: that file loads dev-server-only plugins
// that tests must not pull in. Tests cover pure logic only, so no DOM is needed.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
})
