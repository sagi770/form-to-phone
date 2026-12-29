import { attachmentsOf, localPhoneDigits, parseMoney } from './validate'
import { countedAnswers, findField, isFilled } from './conditions'
import type { AnswerField, Attachment, FormDefinition, Values } from './types'

const pad = (value: number) => String(value).padStart(2, '0')

/** Today as yyyy-mm-dd on the device's own calendar. toISOString() would give the UTC day. */
export function todayIso(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** yyyy-mm-dd as dd/mm/yyyy, the way dates are written in Israel. Anything else is returned as it is. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso
}

/** 1500 as 1,500 and 1500.5 as 1,500.50. Text that is not an amount is returned as it is. */
export function formatMoney(text: string): string {
  const amount = parseMoney(text)
  if (amount === null) return text.trim()
  const [whole, cents] = amount.toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return cents === '00' ? grouped : `${grouped}.${cents}`
}

/** 0501234567 as 050-1234567; other lengths are left as digits. */
export function formatPhone(text: string): string {
  const digits = localPhoneDigits(text)
  if (/^05\d{8}$/.test(digits)) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (/^0\d{8}$/.test(digits)) return `${digits.slice(0, 2)}-${digits.slice(2)}`
  return text.trim()
}

/** The answer as it is shown on the review page and written on the document. Empty when unanswered. */
export function displayValue(field: AnswerField, values: Values, attachments: Attachment[] = []): string {
  const value = values[field.id]
  switch (field.kind) {
    case 'text': {
      if (typeof value !== 'string' || !isFilled(value)) return ''
      if (field.format === 'money') return formatMoney(value)
      if (field.format === 'mobile' || field.format === 'phone') return formatPhone(value)
      return value.trim()
    }
    case 'longText':
      return typeof value === 'string' ? value.trim() : ''
    case 'date':
      return typeof value === 'string' && isFilled(value) ? formatDate(value) : ''
    case 'choice':
      return field.options.find(option => option.id === value)?.label ?? ''
    case 'multiChoice':
      return Array.isArray(value)
        ? field.options.filter(option => value.includes(option.id)).map(option => option.label).join(', ') : ''
    case 'confirm':
      return value === 'yes' ? 'כן' : ''
    case 'files': {
      const count = attachmentsOf(field, attachments).length
      return count === 0 ? '' : count === 1 ? 'צורף קובץ אחד' : `צורפו ${count} קבצים`
    }
    case 'signature':
      return isFilled(value) ? 'נחתם' : ''
  }
}

/** Replaces every {fieldId} with that field's displayed answer. An unknown, empty or hidden one becomes nothing. */
export function interpolate(template: string, form: FormDefinition, values: Values): string {
  const counted = countedAnswers(form, values)
  return template
    .replace(/\{([\w-]+)\}/g, (_, id: string) => {
      const field = findField(form, id)
      return field ? displayValue(field, counted) : ''
    })
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** A name that every file system accepts, with the .pdf ending. */
export function outputFileName(form: FormDefinition, values: Values): string {
  const name = interpolate(form.output.fileName, form, values).replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').replace(/[-–\s]+$/, '').trim()
  return `${name || form.title}.pdf`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ק״ב`
  return `${(bytes / (1024 * 1024)).toFixed(1)} מ״ב`
}
