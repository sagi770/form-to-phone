import { useEffect, useId, useRef, useState } from 'react'
import { formatFileSize } from '../engine/format'
import type { AnswerField, Attachment, ChoiceField, FilesField, MultiChoiceField, NoteBlock, SignatureField, TextField } from '../engine/types'
import type { AttachmentsHandle } from '../engine/useAttachments'
import { attachmentsOf } from '../engine/validate'

export const fieldDomId = (id: string) => `field-${id}`

interface FieldViewProps {
  field: AnswerField
  value: string | string[] | undefined
  error: string | null
  onChange: (value: string | string[]) => void
  onBlur: () => void
  attachments: AttachmentsHandle
  /** The label is the step's own heading, already on the screen: keep it for screen readers only. */
  labelHidden?: boolean
}

const OPTIONAL = ' (לא חובה)'

// How each text format is typed on a phone: the right keyboard, left-to-right for numbers and addresses.
const TEXT_INPUT: Record<NonNullable<TextField['format']>, { type: string; inputMode: 'text' | 'email' | 'tel' | 'numeric' | 'decimal'; ltr: boolean }> = {
  plain: { type: 'text', inputMode: 'text', ltr: false },
  email: { type: 'email', inputMode: 'email', ltr: true },
  mobile: { type: 'tel', inputMode: 'tel', ltr: true },
  phone: { type: 'tel', inputMode: 'tel', ltr: true },
  idNumber: { type: 'text', inputMode: 'numeric', ltr: true },
  digits: { type: 'text', inputMode: 'numeric', ltr: true },
  money: { type: 'text', inputMode: 'decimal', ltr: true },
}

export function Note({ note }: { note: NoteBlock }) {
  return (
    <aside className={`note note--${note.tone ?? 'info'}`}>
      {note.title !== undefined && <p className="note-title">{note.title}</p>}
      {note.paragraphs.map(text => <p key={text}>{text}</p>)}
    </aside>
  )
}

function OptionDetail({ lines }: { lines: string[] | undefined }) {
  if (!lines || lines.length === 0) return null
  return <div className="option-detail">{lines.map(text => <p key={text}>{text}</p>)}</div>
}

function Choice({ field, value, onChange, describedBy }: { field: ChoiceField; value: string; onChange: (value: string) => void; describedBy: string | undefined }) {
  return (
    <div className="options" role="radiogroup" aria-labelledby={`${fieldDomId(field.id)}-label`} aria-describedby={describedBy}>
      {field.options.map(option => (
        <div key={option.id} className={option.id === value ? 'option option--chosen' : 'option'}>
          <label>
            <input type="radio" name={fieldDomId(field.id)} checked={option.id === value} onChange={() => onChange(option.id)} />
            <span>{option.label}</span>
          </label>
          {option.id === value && <OptionDetail lines={option.detail} />}
        </div>
      ))}
    </div>
  )
}

function MultiChoice({ field, value, onChange, describedBy }: { field: MultiChoiceField; value: string[]; onChange: (value: string[]) => void; describedBy: string | undefined }) {
  // Kept in the form's order, whatever order they were ticked in.
  const toggle = (id: string) => onChange(field.options.map(option => option.id).filter(candidate => (candidate === id) !== value.includes(candidate)))
  return (
    <div className="options" role="group" aria-labelledby={`${fieldDomId(field.id)}-label`} aria-describedby={describedBy}>
      {field.options.map(option => (
        <div key={option.id} className={value.includes(option.id) ? 'option option--chosen' : 'option'}>
          <label>
            <input type="checkbox" checked={value.includes(option.id)} onChange={() => toggle(option.id)} />
            <span>{option.label}</span>
          </label>
          {value.includes(option.id) && <OptionDetail lines={option.detail} />}
        </div>
      ))}
    </div>
  )
}

function Thumbnail({ attachment }: { attachment: Attachment }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (attachment.mime === 'application/pdf') return
    const created = URL.createObjectURL(new Blob([attachment.bytes as BlobPart], { type: attachment.mime }))
    setUrl(created)
    return () => URL.revokeObjectURL(created)
  }, [attachment])
  if (url === null) return <span className="file-icon" aria-hidden="true">PDF</span>
  return <img className="file-thumb" src={url} alt="" />
}

function Files({ field, attachments }: { field: FilesField; attachments: AttachmentsHandle }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string[]>([])
  const files = attachmentsOf(field, attachments.attachments)
  const full = field.maxFiles !== undefined && files.length >= field.maxFiles

  const onPicked = async (list: FileList | null) => {
    const picked = [...(list ?? [])]
    if (picked.length === 0) return
    const room = field.maxFiles === undefined ? picked.length : field.maxFiles - files.length
    const leftOut = picked.slice(room).map(file => `אפשר לצרף כאן עד ${field.maxFiles} קבצים. "${file.name}" לא צורף.`)
    setBusy(true)
    setRefused([...await attachments.add(field.id, picked.slice(0, room)), ...leftOut])
    setBusy(false)
    if (input.current) input.current.value = '' // so that the same file can be chosen again after removing it
  }

  return (
    <div className="files">
      {files.length > 0 && (
        <ul className="file-list">
          {files.map(file => (
            <li key={file.id}>
              <Thumbnail attachment={file} />
              <span className="file-name"><bdi>{file.name}</bdi></span>
              <span className="file-size">{formatFileSize(file.bytes.byteLength)}</span>
              <button type="button" className="quiet" onClick={() => void attachments.remove(file.id)} aria-label={`הסרת ${file.name}`}>הסרה</button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        id={fieldDomId(field.id)}
        className="visually-hidden"
        type="file"
        accept="image/*,application/pdf"
        multiple={field.maxFiles !== 1}
        aria-label={field.label}
        tabIndex={-1}
        onChange={event => void onPicked(event.target.files)}
      />
      {!full && (
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'מצרף…' : files.length === 0 ? 'צירוף צילום או קובץ' : 'צירוף קובץ נוסף'}
        </button>
      )}
      {refused.map((message, index) => <p key={index} className="field-error" role="alert">{message}</p>)}
    </div>
  )
}

const SIGNATURE_HEIGHT = 170

/**
 * The drawn strokes alone, as a PNG: the pad is far larger than a signature, and placed whole on a
 * document its empty margins would leave the name floating above the line it belongs on.
 */
function inkOnly(canvas: HTMLCanvasElement): string {
  const context = canvas.getContext('2d')
  if (!context) return ''
  const { width, height } = canvas
  const pixels = context.getImageData(0, 0, width, height).data
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  if (right < 0) return ''
  const margin = 4
  const box = { x: Math.max(0, left - margin), y: Math.max(0, top - margin), right: Math.min(width, right + margin + 1), bottom: Math.min(height, bottom + margin + 1) }
  const cut = document.createElement('canvas')
  cut.width = box.right - box.x
  cut.height = box.bottom - box.y
  cut.getContext('2d')?.drawImage(canvas, box.x, box.y, cut.width, cut.height, 0, 0, cut.width, cut.height)
  return cut.toDataURL('image/png')
}

function Signature({ field, value, onChange }: { field: SignatureField; value: string; onChange: (value: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const loaded = useRef(false)

  // The canvas is sized in device pixels once, and a saved signature is drawn back into it.
  useEffect(() => {
    const element = canvas.current
    if (!element || loaded.current) return
    loaded.current = true
    const ratio = window.devicePixelRatio || 1
    element.width = Math.round(element.clientWidth * ratio)
    element.height = Math.round(SIGNATURE_HEIGHT * ratio)
    const context = element.getContext('2d')
    if (!context) return
    context.lineWidth = 2.2 * ratio
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.strokeStyle = '#10297f'
    if (value !== '') {
      // A saved signature is only its strokes: it is put back in the middle of the pad at its own size.
      const image = new Image()
      image.onload = () => {
        const scale = Math.min(1, element.width / image.width, element.height / image.height)
        const [width, height] = [image.width * scale, image.height * scale]
        context.drawImage(image, (element.width - width) / 2, (element.height - height) / 2, width, height)
      }
      image.src = value
    }
  }, [value])

  const position = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    return { x: (event.clientX - box.left) * (element.width / box.width), y: (event.clientY - box.top) * (element.height / box.height) }
  }

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = true
    const { x, y } = position(event)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + 0.1, y + 0.1) // a tap alone leaves a dot
    context.stroke()
  }

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const context = event.currentTarget.getContext('2d')
    const { x, y } = position(event)
    context?.lineTo(x, y)
    context?.stroke()
  }

  const end = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    drawing.current = false
    onChange(inkOnly(event.currentTarget))
  }

  const clear = () => {
    const element = canvas.current
    element?.getContext('2d')?.clearRect(0, 0, element.width, element.height)
    onChange('')
  }

  return (
    <div className="signature">
      <canvas
        ref={canvas}
        id={fieldDomId(field.id)}
        className="signature-pad"
        style={{ blockSize: SIGNATURE_HEIGHT }}
        role="img"
        aria-label={value === '' ? `${field.label}: עדיין לא נחתם` : `${field.label}: נחתם`}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <div className="signature-bar">
        <span>{value === '' ? 'חותמים באצבע בתוך המסגרת.' : 'נחתם.'}</span>
        <button type="button" className="quiet" onClick={clear} disabled={value === ''}>ניקוי</button>
      </div>
    </div>
  )
}

// One question of the form: its label in the form's own words, the hint, the control and the error.
export default function FieldView({ field, value, error, onChange, onBlur, attachments, labelHidden }: FieldViewProps) {
  const id = fieldDomId(field.id)
  const listId = useId()
  const hintId = field.hint !== undefined ? `${id}-hint` : undefined
  const errorId = error !== null ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  const text = typeof value === 'string' ? value : ''
  const labelText = <>{field.label}{field.required !== true && field.kind !== 'files' && <span className="optional">{OPTIONAL}</span>}</>
  const labelClass = labelHidden ? 'visually-hidden' : undefined
  const grouped = field.kind === 'choice' || field.kind === 'multiChoice' || field.kind === 'files' || field.kind === 'signature'

  let control
  switch (field.kind) {
    case 'text': {
      const input = TEXT_INPUT[field.format ?? 'plain']
      control = (
        <>
          <input
            id={id}
            type={input.type}
            inputMode={input.inputMode}
            dir={input.ltr ? 'ltr' : undefined}
            className={input.ltr ? 'ltr-input' : undefined}
            value={text}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            autoComplete={field.autoComplete ?? 'off'}
            list={field.suggestions ? listId : undefined}
            aria-invalid={error !== null || undefined}
            aria-describedby={describedBy}
            onChange={event => onChange(event.target.value)}
            onBlur={onBlur}
          />
          {field.suggestions && <datalist id={listId}>{field.suggestions.map(option => <option key={option} value={option} />)}</datalist>}
        </>
      )
      break
    }
    case 'longText':
      control = (
        <textarea
          id={id} rows={4} value={text} maxLength={field.maxLength} aria-invalid={error !== null || undefined}
          aria-describedby={describedBy} onChange={event => onChange(event.target.value)} onBlur={onBlur}
        />
      )
      break
    case 'date':
      control = (
        <input
          id={id} type="date" value={text} aria-invalid={error !== null || undefined} aria-describedby={describedBy}
          onChange={event => onChange(event.target.value)} onBlur={onBlur}
        />
      )
      break
    case 'choice':
      control = <Choice field={field} value={text} onChange={onChange} describedBy={describedBy} />
      break
    case 'multiChoice':
      control = <MultiChoice field={field} value={Array.isArray(value) ? value : []} onChange={onChange} describedBy={describedBy} />
      break
    case 'confirm':
      // The sentence is the label of the box itself, so there is no label above it and no "(לא חובה)" beside it:
      // a consent that may be left unticked says so in its own words.
      control = (
        <div className={text === 'yes' ? 'option option--chosen' : 'option'}>
          <label>
            <input
              id={id} type="checkbox" checked={text === 'yes'} aria-invalid={error !== null || undefined}
              aria-describedby={describedBy} onChange={event => onChange(event.target.checked ? 'yes' : '')}
            />
            <span>{field.label}</span>
          </label>
        </div>
      )
      break
    case 'files':
      control = <Files field={field} attachments={attachments} />
      break
    case 'signature':
      control = <Signature field={field} value={text} onChange={onChange} />
      break
  }

  return (
    <div className={error !== null ? 'field field--error' : 'field'}>
      {field.kind === 'confirm' ? null : grouped
        ? <p className={labelHidden ? 'visually-hidden' : 'field-label'} id={`${id}-label`}>{labelText}</p>
        : <label className={labelClass} htmlFor={id}>{labelText}</label>}
      {field.hint !== undefined && <p className="field-hint" id={hintId}>{field.hint}</p>}
      {control}
      {error !== null && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </div>
  )
}
