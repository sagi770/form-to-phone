import { useCallback, useEffect, useRef, useState } from 'react'
import { clearDraft, isUntouched, loadDraft, newDraft, safeStorage, saveDraft, type Draft } from './draft'
import type { FormDefinition } from './types'

const SAVE_DELAY_MS = 250

export interface DraftHandle {
  draft: Draft
  /** False when the browser refuses to store anything: the answers then live only until the tab closes. */
  persisted: boolean
  /** True once anything was typed or sent: there is something to continue, or to delete. */
  started: boolean
  setValue: (id: string, value: string | string[]) => void
  goTo: (screen: string) => void
  markSent: () => void
  reset: () => void
}

// The answers are saved on the device a moment after every change, and at once when the page is hidden,
// so a refresh, a call or a trip to the camera loses nothing.
export function useDraft(form: FormDefinition): DraftHandle {
  const [initial] = useState(() => {
    const saved = loadDraft(form, new Date())
    return { draft: saved ?? newDraft(form, new Date()) }
  })
  const [draft, setDraft] = useState(initial.draft)
  const [persisted, setPersisted] = useState(() => safeStorage() !== null)
  const latest = useRef(draft)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flush = useCallback(() => {
    if (timer.current === null) return
    clearTimeout(timer.current)
    timer.current = null
    const current = latest.current
    if (isUntouched(current, form) && current.screen === 'welcome') clearDraft(form)
    else if (!saveDraft({ ...current, updatedAt: new Date().toISOString() }, form)) setPersisted(false)
  }, [form])

  const update = useCallback((change: (draft: Draft) => Draft) => {
    setDraft(current => {
      const next = change(current)
      latest.current = next
      return next
    })
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY_MS)
  }, [flush])

  useEffect(() => {
    const onHidden = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHidden)
      flush()
    }
  }, [flush])

  return {
    draft,
    persisted,
    started: !isUntouched(draft, form),
    setValue: useCallback((id, value) => update(current => ({ ...current, values: { ...current.values, [id]: value } })), [update]),
    goTo: useCallback(screen => update(current => ({ ...current, screen })), [update]),
    markSent: useCallback(() => update(current => ({ ...current, sentAt: new Date().toISOString() })), [update]),
    reset: useCallback(() => {
      clearDraft(form)
      update(() => newDraft(form, new Date()))
    }, [form, update]),
  }
}
