import { expect, test } from '@playwright/test'
import { example } from '../src/forms/example/definition'
import { exampleSample } from '../src/forms/example/sample'
import { listedForms } from '../src/forms/registry'
import { fillForm, fillStep } from './helpers'

// How every form behaves, shown on the invented example form at /example.
const form = example

test('a wrong answer stops the step, and a corrected one lets it go on', async ({ page }) => {
  await page.goto('/example')
  await page.getByRole('button', { name: 'התחלה', exact: true }).click()
  await fillStep(page, form, 'participant', { ...exampleSample, mobile: '050123' })
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('מספר נייד הוא 10 ספרות')
  await expect(page.getByRole('heading', { level: 1, name: 'פרטי המשתתף' })).toBeVisible()

  await page.getByLabel('טלפון נייד').fill('0501234567')
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'העדפות' })).toBeVisible()
})

test('what is missing is listed on the review page and blocks the document', async ({ page }) => {
  await fillForm(page, form, { ...exampleSample, fullName: '', session: '' })
  await expect(page.getByText('נשארו 2 פרטים להשלים')).toBeVisible()
  await expect(page.getByRole('button', { name: 'הפקת הטופס' })).toBeDisabled()

  await page.getByRole('button', { name: 'פרטי המשתתף', exact: true }).click()
  await page.getByLabel('שם מלא').fill('דנה לדוגמה')
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await page.getByRole('radio', { name: 'ערב', exact: true }).check()
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await expect(page.getByRole('button', { name: 'הפקת הטופס' })).toBeEnabled()
})

test('the browser\'s back button steps back through the form', async ({ page }) => {
  await page.goto('/example')
  await page.getByRole('button', { name: 'התחלה', exact: true }).click()
  await page.getByLabel('שם מלא').fill('דנה לדוגמה')
  await page.getByRole('button', { name: 'הבא', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'העדפות' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'פרטי המשתתף' })).toBeVisible()
  await expect(page.getByLabel('שם מלא')).toHaveValue('דנה לדוגמה')
})

test('answers and attached documents survive a reload, and are deleted on request', async ({ page }) => {
  await fillForm(page, form, exampleSample)
  await page.reload()
  await expect(page.getByText('יש במכשיר הזה טופס שהתחלתם למלא.')).toBeVisible()
  await page.getByRole('button', { name: 'המשך מהמקום שבו עצרתי' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'בדיקה לפני הפקת הטופס' })).toBeVisible()
  await expect(page.getByText('דנה לדוגמה')).toBeVisible()
  await expect(page.getByText('צורף קובץ אחד')).toBeVisible()

  await page.getByRole('button', { name: 'הפקת הטופס' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'הטופס מוכן' })).toBeVisible()
  page.once('dialog', dialog => void dialog.accept())
  await page.getByRole('button', { name: 'מחיקת הפרטים מהמכשיר' }).click()
  await expect(page.getByRole('button', { name: 'התחלה', exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('יש במכשיר הזה טופס שהתחלתם למלא.')).toHaveCount(0)
  const kept = await page.evaluate(async () => {
    const drafts = Object.keys(localStorage).filter(key => key.startsWith('form-to-phone:'))
    const documents = await new Promise<number>(resolve => {
      const request = indexedDB.open('form-to-phone')
      request.onsuccess = () => {
        const count = request.result.transaction('attachments').objectStore('attachments').count()
        count.onsuccess = () => resolve(count.result)
      }
    })
    return { drafts, documents }
  })
  expect(kept).toEqual({ drafts: [], documents: 0 })
})

test('the bare address opens the form when the project has one, and the list otherwise', async ({ page }) => {
  await page.goto('/no-such-form')
  const listed = listedForms()
  if (listed.length === 1) await expect(page.getByRole('heading', { level: 1, name: listed[0].title })).toBeVisible()
  else await expect(page.getByText('טפסים למילוי בטלפון')).toBeVisible()
})

test('the browser itself refuses a request to any other address', async ({ page }) => {
  await page.goto('/example')
  const refusedBy = await page.evaluate(() => new Promise<string>(resolve => {
    document.addEventListener('securitypolicyviolation', event => resolve(event.violatedDirective))
    void fetch('https://example.org/collect', { method: 'POST', body: 'answers' }).catch(() => undefined)
    setTimeout(() => resolve('nothing: the request was allowed'), 3000)
  }))
  expect(refusedBy).toContain('connect-src')
})
