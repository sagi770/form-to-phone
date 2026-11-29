import { useCallback, useEffect, useState } from 'react'
import { attachmentStore, listFresh, type AttachmentStore } from './attachments'
import { keepDays } from './draft'
import { FileRefused, prepareFile } from './prepareFile'
import type { Attachment, FormDefinition } from './types'

export interface AttachmentsHandle {
  attachments: Attachment[]
  /** False until the stored documents were read. */
  ready: boolean
  /** False when documents are only held until the tab closes. */
  persistent: boolean
  /** Adds the chosen files to a field. Returns a message for every file that was refused. */
  add: (fieldId: string, files: File[]) => Promise<string[]>
  remove: (id: string) => Promise<void>
  clear: () => Promise<void>
}

let counter = 0
const newId = () => `${Date.now().toString(36)}-${(counter += 1).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function useAttachments(form: FormDefinition): AttachmentsHandle {
  const [store, setStore] = useState<AttachmentStore | null>(null)
  const [attachments, setAttachments] = useState<Attachment[]>([])

  useEffect(() => {
    let current = true
    void (async () => {
      const opened = await attachmentStore()
      const stored = await listFresh(opened, form.id, keepDays(form), new Date()).catch(() => [])
      if (!current) return
      setAttachments(stored)
      setStore(opened)
    })()
    return () => { current = false }
  }, [form])

  const add = useCallback(async (fieldId: string, files: File[]) => {
    const refused: string[] = []
    const target = store ?? await attachmentStore()
    for (const file of files) {
      try {
        const attachment: Attachment = { ...(await prepareFile(file)), id: newId(), formId: form.id, fieldId, addedAt: new Date().toISOString() }
        await target.add(attachment)
        setAttachments(list => [...list, attachment])
      } catch (error) {
        refused.push(error instanceof FileRefused ? error.message : `לא הצלחנו לצרף את "${file.name}".`)
      }
    }
    return refused
  }, [form.id, store])

  const remove = useCallback(async (id: string) => {
    setAttachments(list => list.filter(item => item.id !== id))
    await (store ?? await attachmentStore()).remove(id).catch(() => undefined)
  }, [store])

  const clear = useCallback(async () => {
    setAttachments([])
    await (store ?? await attachmentStore()).clear(form.id).catch(() => undefined)
  }, [form.id, store])

  return { attachments, ready: store !== null, persistent: store?.persistent ?? true, add, remove, clear }
}
