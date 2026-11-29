import type { Attachment } from './types'

// Attached documents are kept in the browser's IndexedDB: they are too big for localStorage, and they
// must survive the trip to the camera app, which often reloads the page on a phone. When the browser
// refuses a database (some private modes) they are kept in memory, and last until the tab closes.

export interface AttachmentStore {
  /** False when documents are only held in memory. */
  persistent: boolean
  list(formId: string): Promise<Attachment[]>
  add(attachment: Attachment): Promise<void>
  remove(id: string): Promise<void>
  clear(formId: string): Promise<void>
}

export function memoryStore(): AttachmentStore {
  const items = new Map<string, Attachment>()
  return {
    persistent: false,
    list: async formId => [...items.values()].filter(item => item.formId === formId),
    add: async attachment => { items.set(attachment.id, attachment) },
    remove: async id => { items.delete(id) },
    clear: async formId => { for (const item of [...items.values()]) if (item.formId === formId) items.delete(item.id) },
  }
}

const DB_NAME = 'form-to-phone'
const STORE = 'attachments'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('formId', 'formId')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('blocked'))
  })
}

function run<T>(database: IDBDatabase, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode)
    const request = work(transaction.objectStore(STORE))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function databaseStore(database: IDBDatabase): AttachmentStore {
  const list = (formId: string) => run<Attachment[]>(database, 'readonly', store => store.index('formId').getAll(formId))
  return {
    persistent: true,
    list: async formId => (await list(formId)).sort((a, b) => a.addedAt.localeCompare(b.addedAt)),
    add: async attachment => { await run(database, 'readwrite', store => store.put(attachment)) },
    remove: async id => { await run(database, 'readwrite', store => store.delete(id)) },
    clear: async formId => { await Promise.all((await list(formId)).map(item => run(database, 'readwrite', store => store.delete(item.id)))) },
  }
}

let opened: Promise<AttachmentStore> | null = null

/** The device's document store: the database when the browser allows one, memory otherwise. */
export function attachmentStore(): Promise<AttachmentStore> {
  opened ??= (async () => {
    try {
      if (typeof indexedDB === 'undefined') return memoryStore()
      return databaseStore(await openDatabase())
    } catch {
      return memoryStore()
    }
  })()
  return opened
}

/** Removes documents kept longer than the form allows, and returns the rest. */
export async function listFresh(store: AttachmentStore, formId: string, keepDays: number, now: Date): Promise<Attachment[]> {
  const limit = now.getTime() - keepDays * 24 * 60 * 60 * 1000
  const kept: Attachment[] = []
  for (const item of await store.list(formId)) {
    if (Date.parse(item.addedAt) < limit) await store.remove(item.id)
    else kept.push(item)
  }
  return kept
}
