import { useEffect, useRef, useState } from 'react'
import { canShareFile, copyText, downloadFile, mailtoUrl, shareFile } from '../engine/delivery'
import { formatFileSize, interpolate, outputFileName } from '../engine/format'
import { loadAssets } from '../engine/loadAssets'
import type { BuildResult } from '../engine/pdf/buildPdf'
import type { Attachment, FormDefinition, Values } from '../engine/types'
import { missingDocuments } from '../engine/validate'
import { REVIEW } from './screens'

interface FinishProps {
  form: FormDefinition
  values: Values
  attachments: Attachment[]
  sent: boolean
  goTo: (screen: string) => void
  markSent: () => void
  onDelete: () => void | Promise<void>
}

type Produced = { file: File; url: string; pages: number; skipped: BuildResult['skipped'] }
type State = { status: 'building' } | { status: 'failed' } | ({ status: 'ready' } & Produced)

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    if (!await copyText(text)) return
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }
  return <button type="button" className="quiet" onClick={() => void copy()}>{copied ? 'הועתק' : label}</button>
}

// The last screen: the document is built here, in the browser, and handed to the respondent to send.
export default function FinishScreen({ form, values, attachments, sent, goTo, markSent, onDelete }: FinishProps) {
  const [state, setState] = useState<State>({ status: 'building' })
  const [attempt, setAttempt] = useState(0)
  const [shareFailed, setShareFailed] = useState(false)
  // The answers cannot change while this screen is open, so the first render's copy is the one to build from.
  const input = useRef({ form, values, attachments })

  useEffect(() => {
    let current = true
    let url: string | null = null
    setState({ status: 'building' })
    void (async () => {
      try {
        const { form, values, attachments } = input.current
        // The PDF library is most of the app's weight; it is fetched only now, when it is needed.
        const { buildPdf } = await import('../engine/pdf/buildPdf')
        const result = await buildPdf({ form, values, attachments, assets: await loadAssets(form), now: new Date() })
        if (!current) return
        const file = new File([result.bytes as BlobPart], outputFileName(form, values), { type: 'application/pdf' })
        url = URL.createObjectURL(file)
        setState({ status: 'ready', file, url, pages: result.pages, skipped: result.skipped })
      } catch {
        if (current) setState({ status: 'failed' })
      }
    })()
    return () => {
      current = false
      if (url !== null) URL.revokeObjectURL(url)
    }
  }, [attempt])

  if (state.status === 'building') {
    return (
      <>
        <h1>מכינים את הטופס…</h1>
        <p role="status">הקובץ נבנה עכשיו במכשיר שלכם.</p>
      </>
    )
  }

  if (state.status === 'failed') {
    return (
      <>
        <h1>הטופס לא הופק</h1>
        <div className="note note--warning" role="alert">
          <p>משהו השתבש בבניית הקובץ. מה שמילאתם שמור. כדאי לבדוק שיש חיבור לאינטרנט ולנסות שוב.</p>
        </div>
        <div className="button-stack">
          <button type="button" className="primary" onClick={() => setAttempt(count => count + 1)}>ניסיון נוסף</button>
          <button type="button" onClick={() => goTo(REVIEW)}>חזרה לבדיקה</button>
        </div>
      </>
    )
  }

  const { file, url, pages, skipped } = state
  const { recipient } = form.delivery
  const subject = interpolate(form.delivery.subject, form, values)
  const body = form.delivery.body.map(line => interpolate(line, form, values))
  const share = canShareFile(file)
  const separately = [
    ...missingDocuments(form, values, attachments).map(({ field }) => field.label),
    ...skipped.map(item => `${item.label} (${item.name})`),
  ]

  const onShare = async () => {
    const outcome = await shareFile(file)
    if (outcome === 'shared') markSent()
    setShareFailed(outcome === 'failed')
  }
  const onDownload = () => {
    downloadFile(file)
    markSent()
  }

  return (
    <>
      <h1>הטופס מוכן</h1>

      <div className="file-card">
        <p className="file-card-name"><bdi>{file.name}</bdi></p>
        <p className="file-card-meta">{pages === 1 ? 'עמוד אחד' : `${pages} עמודים`} · {formatFileSize(file.size)}</p>
        <a className="button" href={url} target="_blank" rel="noopener">פתיחה לבדיקה</a>
      </div>

      {separately.length > 0 && (
        <div className="note note--warning">
          <p className="note-title">לצרף למייל בנפרד</p>
          <ul className="problem-list">{separately.map(item => <li key={item}>{item}</li>)}</ul>
        </div>
      )}

      <h2>שולחים את הקובץ במייל</h2>
      {form.delivery.note !== undefined && <p>{form.delivery.note}</p>}
      {recipient.email !== undefined && (
        <div className="send-row">
          <p>אל {recipient.name}: <span dir="ltr" className="send-address">{recipient.email}</span></p>
          <CopyButton text={recipient.email} label="העתקת הכתובת" />
        </div>
      )}

      <div className="button-stack">
        {share && <button type="button" className="primary" onClick={() => void onShare()}>שיתוף הקובץ למייל</button>}
        <button type="button" className={share ? undefined : 'primary'} onClick={onDownload}>הורדת הקובץ</button>
        {recipient.email !== undefined && (
          <a className="button" href={mailtoUrl(recipient.email, subject, body)} onClick={markSent}>פתיחת מייל מוכן</a>
        )}
      </div>
      <p className="nav-hint">
        {share
          ? 'בשיתוף בוחרים באפליקציית המייל, מדביקים את הכתובת ושולחים. '
          : ''}
        מייל מוכן נפתח עם הכתובת, הנושא והטקסט; את הקובץ שהורד מצרפים אליו.
      </p>
      {shareFailed && <p className="field-error" role="alert">השיתוף לא הצליח. אפשר להוריד את הקובץ ולצרף אותו למייל.</p>}

      <details className="message">
        <summary>נושא וטקסט מוצעים למייל</summary>
        <div className="send-row">
          <p>{subject}</p>
          <CopyButton text={subject} label="העתקת הנושא" />
        </div>
        <div className="send-row">
          <p className="message-body">{body.join('\n')}</p>
          <CopyButton text={body.join('\n')} label="העתקת הטקסט" />
        </div>
      </details>

      <div className="after-send">
        {sent && <p className="resume-status">שלחתם? אפשר למחוק את הפרטים מהמכשיר.</p>}
        <div className="button-stack">
          <button type="button" onClick={() => goTo(REVIEW)}>חזרה לעריכה</button>
          <button type="button" className="danger" onClick={() => void onDelete()}>מחיקת הפרטים מהמכשיר</button>
        </div>
      </div>
    </>
  )
}
