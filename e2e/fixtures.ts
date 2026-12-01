import { test as base, expect } from '@playwright/test'
import { TODAY } from './playwright.config'

type Fixtures = {
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  // Sets the browser clock to the same "today" as the backend, keeping the real time of day.
  page: async ({ page }, use) => {
    const real = new Date()
    const [year, month, day] = TODAY.split('-').map(Number)
    await page.clock.setSystemTime(
      new Date(year, month - 1, day, real.getHours(), real.getMinutes(), real.getSeconds()),
    )
    await use(page)
  },

  // Fails any test that logs an error in the browser console.
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await use(errors)
      expect(errors, 'browser console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
