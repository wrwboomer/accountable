import type { Page } from '@playwright/test'
import { expect } from './fixtures'

export const dialog = (page: Page) => page.getByRole('dialog')
export const alert = (page: Page) => page.getByRole('alertdialog')

/** Picks a record in one of the searchable pickers, such as Organization or Main contact. */
export async function pick(page: Page, field: string, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${field}:`) }).click()
  await page.locator('[cmdk-input]').fill(name)
  await page.getByRole('option', { name, exact: true }).click()
}

/** Chooses an option in a select, such as Stage or Status. */
export async function choose(page: Page, field: string, option: string) {
  await page.getByRole('combobox', { name: field }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** Chooses a day in a date picker; it opens on the selected month, so pass a date in it. */
export async function chooseDay(page: Page, field: string, day: RegExp) {
  await page.getByRole('button', { name: new RegExp(`^${field}:`) }).click()
  await page.getByRole('button', { name: day }).click()
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible()
}

/** A table row by the text of its first cell. */
export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) })
