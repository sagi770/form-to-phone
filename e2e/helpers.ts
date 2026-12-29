import { mkdirSync, readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { visibleFields } from '../src/engine/conditions'
import type { FormDefinition, Values } from '../src/engine/types'

// An invented document, larger than the app keeps, so that attaching it goes through the same
// shrinking a phone photo does.
export const PHOTO = readFileSync(new URL('./fixtures/document.jpg', import.meta.url))

/** With SHOTS=<folder>, every screen the tests pass through is saved there as a picture, to be looked at. */
export async function shot(page: Page, name: string): Promise<void> {
  const folder = process.env.SHOTS
  if (!folder) return
  mkdirSync(folder, { recursive: true })
  await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true })
}

/** Everything the browser complained about while the test ran. A form must leave this empty. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('pageerror', error => problems.push(`page error: ${error.message}`))
  page.on('console', message => { if (message.type() === 'error') problems.push(`console: ${message.text()}`) })
  page.on('requestfailed', request => problems.push(`request failed: ${request.url()}`))
  return problems
}

/** Requests to anywhere but the app's own address. The promise that nothing leaves the phone depends on none. */
export function collectOutsideRequests(page: Page, baseURL: string): string[] {
  const outside: string[] = []
  page.on('request', request => {
    const url = request.url()
    if (!url.startsWith(baseURL) && !url.startsWith('blob:') && !url.startsWith('data:')) outside.push(url)
  })
  return outside
}

export interface FillOptions {
  /** false leaves every document unattached, to test the reminders. Default: one photo per document asked for. */
  attach?: boolean
}

/** Answers one step from `values`, the way a person would: typing, tapping options, attaching a photo, signing. */
export async function fillStep(page: Page, form: FormDefinition, stepId: string, values: Values, { attach = true }: FillOptions = {}): Promise<void> {
  const step = form.steps.find(candidate => candidate.id === stepId)!
  await expect(page.getByRole('heading', { level: 1, name: step.title })).toBeVisible()
  for (const field of visibleFields(step, form, values)) {
    if (field.kind === 'note') continue
    const value = values[field.id]
    const control = page.locator(`#field-${field.id}`)
    // Options are looked up inside their own question: two questions on one step often share "כן" and "לא".
    const group = page.locator(`[aria-labelledby="field-${field.id}-label"]`)
    switch (field.kind) {
      case 'text':
      case 'longText':
      case 'date':
        if (typeof value === 'string') await control.fill(value)
        break
      case 'choice': {
        const option = field.options.find(candidate => candidate.id === value)
        if (option) await group.getByRole('radio', { name: option.label, exact: true }).check()
        break
      }
      case 'multiChoice':
        for (const option of field.options.filter(candidate => Array.isArray(value) && value.includes(candidate.id))) {
          await group.getByRole('checkbox', { name: option.label, exact: true }).check()
        }
        break
      case 'confirm':
        if (value === 'yes') await control.check()
        break
      case 'files':
        if (!attach) break
        await control.setInputFiles({ name: `${field.id}.jpg`, mimeType: 'image/jpeg', buffer: PHOTO })
        await expect(page.getByRole('button', { name: `הסרת ${field.id}.jpg` })).toBeVisible()
        break
      case 'signature': {
        if (typeof value !== 'string' || value === '') break
        await control.scrollIntoViewIfNeeded()
        const box = (await control.boundingBox())!
        await page.mouse.move(box.x + 30, box.y + 60)
        await page.mouse.down()
        await page.mouse.move(box.x + 90, box.y + 110, { steps: 4 })
        await page.mouse.move(box.x + 160, box.y + 50, { steps: 4 })
        await page.mouse.up()
        await expect(page.getByText('נחתם.')).toBeVisible()
        break
      }
    }
  }
}

/** From the welcome page to the review page, answering every step from `values`. */
export async function fillForm(page: Page, form: FormDefinition, values: Values, options: FillOptions = {}): Promise<void> {
  await page.goto(`/${form.id}`)
  await expect(page.getByRole('heading', { level: 1, name: form.title })).toBeVisible()
  await shot(page, `${form.id}-0-welcome`)
  await page.getByRole('button', { name: 'התחלה', exact: true }).click()
  for (const [index, step] of form.steps.entries()) {
    await fillStep(page, form, step.id, values, options)
    await shot(page, `${form.id}-${index + 1}-${step.id}`)
    await page.getByRole('button', { name: 'הבא', exact: true }).click()
  }
  await expect(page.getByRole('heading', { level: 1, name: 'בדיקה לפני הפקת הטופס' })).toBeVisible()
}
