import { describe, expect, it } from 'vitest'
import { example as form } from '../forms/example/definition'
import { memoryStore, listFresh } from './attachments'
import { clearDraft, draftKey, isUntouched, loadDraft, newDraft, saveDraft } from './draft'
import type { Attachment } from './types'

/** A stand-in for localStorage. */
function fakeStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() { return items.size },
    clear: () => items.clear(),
    getItem: key => items.get(key) ?? null,
    key: index => [...items.keys()][index] ?? null,
    removeItem: key => { items.delete(key) },
    setItem: (key, value) => { items.set(key, value) },
  }
}

const NOW = new Date(2026, 10, 29, 12)
const daysLater = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000)

describe('drafts', () => {
  it('starts with today in the date the form fills by itself, and counts as untouched', () => {
    const draft = newDraft(form, NOW)
    expect(draft.values).toEqual({ signedOn: '2026-11-29' })
    expect(isUntouched(draft, form)).toBe(true)
    expect(isUntouched({ ...draft, values: { ...draft.values, fullName: 'י' } }, form)).toBe(false)
    expect(isUntouched({ ...draft, sentAt: NOW.toISOString() }, form)).toBe(false)
  })

  it('comes back as it was saved', () => {
    const storage = fakeStorage()
    const draft = { ...newDraft(form, NOW), values: { fullName: 'דנה', topics: ['basics'] }, screen: 'preferences' }
    expect(saveDraft(draft, form, storage)).toBe(true)
    expect(loadDraft(form, daysLater(1), storage)).toEqual(draft)
  })

  it('is removed once it is older than the form keeps', () => {
    const storage = fakeStorage()
    saveDraft(newDraft(form, NOW), form, storage)
    expect(loadDraft(form, daysLater(8), storage)).toBeNull()
    expect(storage.getItem(draftKey(form))).toBeNull()
  })

  it('is not loaded into another form, another version, or from damaged data', () => {
    const storage = fakeStorage()
    saveDraft(newDraft(form, NOW), form, storage)
    expect(loadDraft({ ...form, id: 'another-form' }, NOW, storage)).toBeNull()
    expect(loadDraft({ ...form, version: form.version + 1 }, NOW, storage)).toBeNull()
    storage.setItem(draftKey(form), JSON.stringify({ formId: form.id, version: form.version, values: { fullName: 5 } }))
    expect(loadDraft(form, NOW, storage)).toBeNull()
    storage.setItem(draftKey(form), 'not json')
    expect(loadDraft(form, NOW, storage)).toBeNull()
  })

  it('works without storage: nothing is saved and nothing breaks', () => {
    expect(saveDraft(newDraft(form, NOW), form, null)).toBe(false)
    expect(loadDraft(form, NOW, null)).toBeNull()
    expect(() => clearDraft(form, null)).not.toThrow()
  })
})

describe('kept documents', () => {
  const document = (id: string, formId: string, addedAt: Date): Attachment => ({
    id, formId, fieldId: 'studentCard', name: `${id}.jpg`, mime: 'image/jpeg', bytes: new Uint8Array([1, 2]), addedAt: addedAt.toISOString(),
  })

  it('belong to one form, and are removed once older than the form keeps', async () => {
    const store = memoryStore()
    await store.add(document('old', form.id, NOW))
    await store.add(document('fresh', form.id, daysLater(6)))
    await store.add(document('other', 'another-form', NOW))
    expect((await listFresh(store, form.id, 7, daysLater(8))).map(item => item.id)).toEqual(['fresh'])
    expect((await store.list(form.id)).map(item => item.id)).toEqual(['fresh'])
    await store.clear(form.id)
    expect(await store.list(form.id)).toEqual([])
    expect((await store.list('another-form')).map(item => item.id)).toEqual(['other'])
  })
})
