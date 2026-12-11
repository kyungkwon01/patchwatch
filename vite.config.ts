import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths let the same build run at a domain root or under /patchwatch/ on GitHub Pages.
  base: './',
  plugins: [react()],
  // Tests run in plain Node by default, which starts fast. Files that render
  // React opt in to a fake browser with a `@vitest-environment jsdom` comment.
  test: {
    environment: 'node',
  },
})
