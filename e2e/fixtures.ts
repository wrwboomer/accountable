import { test as base, expect } from '@playwright/test'
import { TODAY } from './playwright.config'

type Options = {
  // Which data the test starts with. Most tests use the sample data.
  dataset: 'sample' | 'empty' | 'large'
}

type Fixtures = {
  consoleErrors: string[]
}

export const test = base.extend<Options & Fixtures>({
  dataset: ['sample', { option: true }],

  // Resets the test database before each test, then sets the browser clock to the backend's
  // "today", keeping the real time of day.
  page: async ({ page, dataset }, use) => {
    const response = await page.request.post('/api/test/reset', { data: { dataset } })
    expect(response.status(), 'test database reset').toBe(204)
    const real = new Date()
    const [year, month, day] = TODAY.split('-').map(Number)
    await page.clock.setSystemTime(
      new Date(year, month - 1, day, real.getHours(), real.getMinutes(), real.getSeconds()),
    )
    await use(page)
  },

  // Fails any test that logs an error in the browser console. Chrome also logs a line for every
  // 4xx response; the app expects and handles 404, 409 and 422 (a missing record, a blocked
  // delete, a field error), so only those network lines are let through.
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      const handled = /^Failed to load resource: the server responded with a status of (404|409|422)\b/
      page.on('console', (message) => {
        if (message.type() === 'error' && !handled.test(message.text())) errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await use(errors)
      expect(errors, 'browser console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
