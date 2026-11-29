import { isFilled, visibleAnswerFields } from './conditions'
import type { AnswerField, Attachment, FilesField, FormDefinition, Step, TextField, Values } from './types'

const digitsOf = (text: string) => text.replace(/\D/g, '')

/** Israeli ID number: up to 9 digits, padded on the left, with a valid check digit. */
export function isValidIsraeliId(text: string): boolean {
  const digits = text.trim()
  if (!/^\d{5,9}$/.test(digits)) return false
  const padded = digits.padStart(9, '0')
  if (padded === '000000000') return false
  let sum = 0
  for (let index = 0; index < 9; index += 1) {
    const product = Number(padded[index]) * (index % 2 === 0 ? 1 : 2)
    sum += product > 9 ? product - 9 : product
  }
  return sum % 10 === 0
}

/** A phone number as dialled inside Israel: +972 and 972 prefixes become a leading 0. */
export function localPhoneDigits(text: string): string {
  const digits = digitsOf(text)
  return digits.startsWith('972') ? `0${digits.slice(3)}` : digits
}

export const isValidMobile = (text: string) => /^05\d{8}$/.test(localPhoneDigits(text))
export const isValidPhone = (text: string) => /^0\d{8,9}$/.test(localPhoneDigits(text))
export const isValidEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text.trim())

/** The amount as a number, or null when the text is not an amount above zero with at most two decimals. */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[\s,₪]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const amount = Number(cleaned)
  return amount > 0 ? amount : null
}

export function isValidIsoDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function textError(field: TextField, text: string): string | null {
  const value = text.trim()
  switch (field.format ?? 'plain') {
    case 'email':
      if (!isValidEmail(value)) return 'כתובת המייל לא נראית תקינה.'
      break
    case 'mobile':
      if (!isValidMobile(value)) return 'מספר נייד הוא 10 ספרות ומתחיל ב־05.'
      break
    case 'phone':
      if (!isValidPhone(value)) return 'מספר טלפון הוא 9 או 10 ספרות ומתחיל ב־0.'
      break
    case 'idNumber':
      if (!isValidIsraeliId(value)) return 'מספר תעודת הזהות לא תקין. כדאי לבדוק את הספרות, כולל ספרת הביקורת.'
      break
    case 'digits':
      if (!/^\d+$/.test(value)) return 'כאן כותבים ספרות בלבד.'
      break
    case 'money':
      if (parseMoney(value) === null) return 'כותבים סכום במספרים, למשל 1500 או 1500.50.'
      break
    case 'plain':
      break
  }
  if (field.minLength !== undefined && value.length < field.minLength) return `צריך לפחות ${field.minLength} תווים.`
  if (field.maxLength !== undefined && value.length > field.maxLength) return `אפשר עד ${field.maxLength} תווים.`
  return null
}

/** What is wrong with a given answer, in words for the respondent. An empty answer is never an error here. */
export function fieldError(field: AnswerField, value: string | string[] | undefined): string | null {
  if (!isFilled(value)) return null
  switch (field.kind) {
    case 'text':
      return typeof value === 'string' ? textError(field, value) : null
    case 'longText':
      return typeof value === 'string' && field.maxLength !== undefined && value.length > field.maxLength
        ? `אפשר עד ${field.maxLength} תווים.` : null
    case 'date':
      return typeof value === 'string' && isValidIsoDate(value) ? null : 'התאריך לא תקין.'
    case 'choice':
      return field.options.some(option => option.id === value) ? null : 'צריך לבחור אחת מהאפשרויות.'
    case 'multiChoice':
      return Array.isArray(value) && value.every(id => field.options.some(option => option.id === id))
        ? null : 'צריך לבחור מתוך האפשרויות.'
    case 'confirm':
    case 'files':
    case 'signature':
      return null
  }
}

export function attachmentsOf(field: FilesField, attachments: Attachment[]): Attachment[] {
  return attachments.filter(attachment => attachment.fieldId === field.id)
}

export function isAnswered(field: AnswerField, values: Values, attachments: Attachment[]): boolean {
  return field.kind === 'files' ? attachmentsOf(field, attachments).length > 0 : isFilled(values[field.id])
}

export interface Problem { step: Step; field: AnswerField; message: string }

/** Everything that stops the form from being produced: empty required answers and answers with an error. */
export function problems(form: FormDefinition, values: Values, attachments: Attachment[]): Problem[] {
  return visibleAnswerFields(form, values).flatMap(({ step, field }): Problem[] => {
    const error = fieldError(field, values[field.id])
    if (error !== null) return [{ step, field, message: error }]
    if (field.required === true && !isAnswered(field, values, attachments)) return [{ step, field, message: 'חסר' }]
    return []
  })
}

/** Optional documents that were not attached. They do not stop anything; the respondent is reminded. */
export function missingDocuments(form: FormDefinition, values: Values, attachments: Attachment[]): { step: Step; field: FilesField }[] {
  return visibleAnswerFields(form, values).flatMap(({ step, field }) =>
    field.kind === 'files' && field.required !== true && attachmentsOf(field, attachments).length === 0 ? [{ step, field }] : [])
}

/** Errors on one step's filled answers. Empty required answers are left for the review page. */
export function stepErrors(step: Step, form: FormDefinition, values: Values): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const { step: owner, field } of visibleAnswerFields(form, values)) {
    if (owner.id !== step.id) continue
    const error = fieldError(field, values[field.id])
    if (error !== null) errors[field.id] = error
  }
  return errors
}
