import os from 'node:os'
import path from 'node:path'
import { defineConfig } from '@playwright/test'

// The tests run their own servers on their own ports with their own database,
// so they never touch data/accountable.db and can run while the app is open.
export const TODAY = '2026-11-30'
const API_PORT = 8001
const WEB_PORT = 5174
const dbPath = path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db')

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // A test left as .only would quietly skip the rest, so it fails the run instead.
  forbidOnly: true,
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT} --log-level warning`,
      cwd: '..',
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ACCOUNTABLE_DB_PATH: dbPath,
        ACCOUNTABLE_TODAY: TODAY,
        ACCOUNTABLE_TEST_MODE: '1',
      },
    },
    {
      // --bypass-lock lets the tests' server run while the app's own dev server is open.
      command: 'node ../node_modules/vite/bin/vite.js --clearScreen false --logLevel warn --bypass-lock',
      cwd: '../frontend',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
        ACCOUNTABLE_API_PORT: String(API_PORT),
      },
    },
  ],
})
