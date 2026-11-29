import { allAnswerFields } from './conditions'
import { todayIso } from './format'
import type { FormDefinition, Values } from './types'

export const DEFAULT_KEEP_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

/** What is kept on the device between visits: the answers and the place in the form. Documents are kept apart. */
export interface Draft {
  formId: string
  version: number
  values: Values
  screen: string
  updatedAt: string
  /** When the output was last shared, downloaded or mailed. */
  sentAt: string | null
}

export const keepDays = (form: FormDefinition) => form.keepDays ?? DEFAULT_KEEP_DAYS

// The version is part of the key, so a draft saved by an older shape of the form is simply not found.
export const draftKey = (form: FormDefinition) => `form-to-phone:${form.id}:v${form.version}`

export function newDraft(form: FormDefinition, now: Date): Draft {
  const values: Values = {}
  for (const field of allAnswerFields(form)) {
    if (field.kind === 'date' && field.defaultToday) values[field.id] = todayIso(now)
  }
  return { formId: form.id, version: form.version, values, screen: 'welcome', updatedAt: now.toISOString(), sentAt: null }
}

/** True while nothing was typed: only the dates the form filled in by itself. */
export function isUntouched(draft: Draft, form: FormDefinition): boolean {
  const fresh = newDraft(form, new Date(draft.updatedAt)).values
  return draft.sentAt === null && Object.entries(draft.values).every(([id, value]) =>
    Array.isArray(value) ? value.length === 0 : value.trim() === '' || fresh[id] === value)
}

// localStorage can throw on access (blocked site data) or on write (private mode, full device).
export function safeStorage(): Storage | null {
  try {
    const storage = globalThis.localStorage
    if (!storage) return null
    storage.setItem('form-to-phone:probe', '1')
    storage.removeItem('form-to-phone:probe')
    return storage
  } catch {
    return null
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isValue = (value: unknown) => typeof value === 'string' || (Array.isArray(value) && value.every(item => typeof item === 'string'))

function parseDraft(raw: string, form: FormDefinition): Draft | null {
  let value: unknown
  try { value = JSON.parse(raw) } catch { return null }
  if (!isObject(value) || value.formId !== form.id || value.version !== form.version) return null
  const valid = isObject(value.values) && Object.values(value.values).every(isValue)
    && typeof value.screen === 'string'
    && typeof value.updatedAt === 'string' && !Number.isNaN(Date.parse(value.updatedAt))
    && (value.sentAt === null || typeof value.sentAt === 'string')
  return valid ? (value as unknown as Draft) : null
}

/** The stored draft, or null when there is none. One that is damaged or older than the form keeps is removed. */
export function loadDraft(form: FormDefinition, now: Date, storage: Storage | null = safeStorage()): Draft | null {
  if (!storage) return null
  let raw: string | null
  try { raw = storage.getItem(draftKey(form)) } catch { return null }
  if (raw === null) return null
  const draft = parseDraft(raw, form)
  if (draft && now.getTime() - Date.parse(draft.updatedAt) <= keepDays(form) * DAY_MS) return draft
  clearDraft(form, storage)
  return null
}

export function saveDraft(draft: Draft, form: FormDefinition, storage: Storage | null = safeStorage()): boolean {
  if (!storage) return false
  try {
    storage.setItem(draftKey(form), JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function clearDraft(form: FormDefinition, storage: Storage | null = safeStorage()): void {
  try { storage?.removeItem(draftKey(form)) } catch { /* nothing to clear if storage refuses */ }
}
