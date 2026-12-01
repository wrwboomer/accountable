import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The end-to-end tests run their own servers on other ports, so both ports can be set.
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // A test left as .only would quietly skip the rest, so it fails the run instead.
    allowOnly: false,
  },
})
