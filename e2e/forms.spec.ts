import { copyFileSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { outputFileName } from '../src/engine/format'
import { FORMS } from '../src/forms/registry'
import { collectOutsideRequests, collectProblems, fillForm, shot } from './helpers'

// Every form in the registry is filled from its own sample, on a phone and on a desktop, up to the
// downloaded file. A new form is covered the moment it is registered.
for (const { form, sample } of FORMS) {
  test(`${form.id}: filled from start to the downloaded document`, async ({ page, baseURL }) => {
    const problems = collectProblems(page)
    const outside = collectOutsideRequests(page, baseURL!)

    await fillForm(page, form, sample)
    await expect(page.getByText(/נשאר(ו)? .* להשלים/)).toHaveCount(0)
    await shot(page, `${form.id}-8-review`)

    await page.getByRole('button', { name: 'הפקת הטופס' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'הטופס מוכן' })).toBeVisible()
    await expect(page.getByText(outputFileName(form, sample))).toBeVisible()
    await shot(page, `${form.id}-9-finish`)

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'הורדת הקובץ' }).click(),
    ])
    expect(download.suggestedFilename()).toBe(outputFileName(form, sample))
    const produced = await PDFDocument.load(readFileSync(await download.path()))
    expect(produced.getPageCount()).toBeGreaterThanOrEqual(1)
    expect(produced.getTitle()).toBe(form.title)
    // With SHOTS set, the file the browser really produced is kept beside the pictures.
    if (process.env.SHOTS) copyFileSync(await download.path(), `${process.env.SHOTS}/${form.id}.pdf`)

    expect(problems).toEqual([])
    expect(outside).toEqual([])
  })
}
