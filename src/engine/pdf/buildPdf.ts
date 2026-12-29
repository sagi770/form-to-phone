import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import { findField, isAnswerField, isFilled, visibleFields } from '../conditions'
import { displayValue, formatDate, todayIso } from '../format'
import type { Attachment, FormDefinition, ImagePlacement, MarkPlacement, TextPlacement, Values } from '../types'
import { attachmentsOf } from '../validate'
import { drawLeftToRight, fit, widthOf, wrap } from './text'
import { visualOrder } from './visual'

export interface PdfAssets {
  regular: Uint8Array
  bold: Uint8Array
  /** The original document, when the form has a template. */
  template?: Uint8Array
}

export interface BuildInput {
  form: FormDefinition
  values: Values
  attachments: Attachment[]
  assets: PdfAssets
  now: Date
}

export interface BuildResult {
  bytes: Uint8Array
  pages: number
  /** Answers that did not fit their blank even at the smallest size; they are written anyway. */
  overflow: string[]
  /** Attached files that could not be added as pages, to be sent separately. */
  skipped: { name: string; label: string }[]
}

// The answers are written in pen blue, so that what was filled in stands apart from what was printed.
const INK = rgb(0.06, 0.16, 0.52)
const BLACK = rgb(0.1, 0.1, 0.12)
const MUTED = rgb(0.38, 0.39, 0.45)
const RULE = rgb(0.8, 0.81, 0.86)

const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 50
const DEFAULT_SIZE = 11

interface Fonts { regular: PDFFont; bold: PDFFont }

/** Draws one line. `x` is its left end and `baseline` is measured from the top of the page, like the placements. */
function drawLine(page: PDFPage, font: PDFFont, line: string, x: number, baseline: number, size: number, color = INK) {
  page.drawText(visualOrder(line), { x, y: page.getHeight() - baseline, size, font, color })
}

function drawTextPlacement(page: PDFPage, font: PDFFont, placement: TextPlacement, text: string): boolean {
  const width = placement.x1 - placement.x0
  // A blank has no line breaks of its own: an answer typed on several lines is written as one run and wrapped to fit.
  const fitted = fit(font, text.replace(/\s*\n\s*/g, ' '), width, placement.size ?? DEFAULT_SIZE, placement.maxLines ?? 1)
  const align = placement.align ?? 'right'
  fitted.lines.forEach((line, index) => {
    const lineWidth = widthOf(font, line, fitted.size)
    const x = align === 'right' ? placement.x1 - lineWidth
      : align === 'left' ? placement.x0
      : placement.x0 + (width - lineWidth) / 2
    // By default the last line sits on the blank and earlier lines stack above it; 'down' starts on the blank.
    const step = placement.stack === 'down' ? index : index - (fitted.lines.length - 1)
    const baseline = placement.baseline + step * fitted.size * 1.12
    drawLine(page, font, line, x, baseline, fitted.size)
  })
  return fitted.fits
}

function drawMark(page: PDFPage, placement: MarkPlacement) {
  const height = page.getHeight()
  const size = placement.size ?? 10
  const stroke = { thickness: 1.5, color: INK }
  const point = (dx: number, dy: number) => ({ x: placement.x + dx, y: height - (placement.y + dy) })
  switch (placement.shape) {
    case 'check':
      page.drawLine({ start: point(-size * 0.45, 0), end: point(-size * 0.1, size * 0.38), ...stroke })
      page.drawLine({ start: point(-size * 0.1, size * 0.38), end: point(size * 0.55, -size * 0.5), ...stroke })
      break
    case 'cross':
      page.drawLine({ start: point(-size / 2, -size / 2), end: point(size / 2, size / 2), ...stroke })
      page.drawLine({ start: point(-size / 2, size / 2), end: point(size / 2, -size / 2), ...stroke })
      break
    case 'box': {
      // A rounded frame around printed words, the way a pen circles a choice without touching its neighbours.
      const w = placement.width ?? size
      const h = placement.height ?? size
      const r = Math.min(4, w / 2, h / 2)
      const path = `M ${r},0 H ${w - r} Q ${w},0 ${w},${r} V ${h - r} Q ${w},${h} ${w - r},${h} H ${r} Q 0,${h} 0,${h - r} V ${r} Q 0,0 ${r},0 Z`
      page.drawSvgPath(path, { x: placement.x, y: height - placement.y, borderColor: INK, borderWidth: 1.3 })
      break
    }
    case 'ellipse': {
      const boxWidth = placement.width ?? size
      const boxHeight = placement.height ?? size
      page.drawEllipse({
        x: placement.x + boxWidth / 2, y: height - (placement.y + boxHeight / 2),
        xScale: boxWidth / 2, yScale: boxHeight / 2, borderColor: INK, borderWidth: 1.3,
      })
      break
    }
    case 'underline': {
      const y = placement.y + (placement.height ?? 0)
      page.drawLine({ start: { x: placement.x, y: height - y }, end: { x: placement.x + (placement.width ?? size), y: height - y }, ...stroke })
      break
    }
  }
}

function dataUrlBytes(dataUrl: string): Uint8Array | null {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl)
  if (!match) return null
  const binary = atob(match[1])
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

/** Draws the image as large as the box allows without stretching it, against the box's right edge, standing on its bottom. */
function drawImageInBox(page: PDFPage, image: PDFImage, box: { x: number; y: number; width: number; height: number }) {
  const scale = Math.min(box.width / image.width, box.height / image.height)
  const width = image.width * scale
  page.drawImage(image, { x: box.x + box.width - width, y: page.getHeight() - box.y - box.height, width, height: image.height * scale })
}

async function drawImagePlacement(doc: PDFDocument, page: PDFPage, placement: ImagePlacement, value: string) {
  const bytes = dataUrlBytes(value)
  if (bytes) drawImageInBox(page, await doc.embedPng(bytes), placement)
}

async function fillTemplate(doc: PDFDocument, fonts: Fonts, input: BuildInput, overflow: string[]) {
  const { form, values, attachments } = input
  const pages = doc.getPages()
  const shown = new Set(form.steps.flatMap(step => visibleFields(step, form, values)).map(field => field.id))
  for (const placement of form.output.template?.placements ?? []) {
    const page = pages[placement.page]
    const field = findField(form, placement.field)
    if (!page || !field || !shown.has(field.id)) continue
    const value = values[field.id]
    if (placement.kind === 'text') {
      const text = displayValue(field, values, attachments)
      if (text !== '' && !drawTextPlacement(page, fonts.regular, placement, text)) overflow.push(field.id)
    } else if (placement.kind === 'mark') {
      const chosen = Array.isArray(value) ? value.includes(placement.option) : value === placement.option
      if (chosen) drawMark(page, placement)
    } else if (typeof value === 'string' && isFilled(value)) {
      await drawImagePlacement(doc, page, placement, value)
    }
  }
}

/** A cursor that writes right-aligned lines down an A4 page and opens a new page when it runs out. */
class Writer {
  page: PDFPage
  y = MARGIN
  constructor(private doc: PDFDocument) {
    this.page = doc.addPage([A4.width, A4.height])
  }

  room(height: number) {
    if (this.y + height <= A4.height - MARGIN) return
    this.page = this.doc.addPage([A4.width, A4.height])
    this.y = MARGIN
  }

  text(font: PDFFont, text: string, size: number, color = BLACK, gapAfter = 4) {
    const width = A4.width - 2 * MARGIN
    for (const line of wrap(font, text, width, size)) {
      this.room(size * 1.4)
      this.y += size
      drawLine(this.page, font, line, A4.width - MARGIN - widthOf(font, line, size), this.y, size, color)
      this.y += size * 0.4
    }
    this.y += gapAfter
  }

  rule() {
    this.page.drawLine({
      start: { x: MARGIN, y: A4.height - this.y }, end: { x: A4.width - MARGIN, y: A4.height - this.y }, thickness: 0.7, color: RULE,
    })
    this.y += 10
  }
}

async function writeSummary(doc: PDFDocument, fonts: Fonts, input: BuildInput) {
  const { form, values, attachments, now } = input
  const writer = new Writer(doc)
  writer.text(fonts.bold, form.title, 19, BLACK, 2)
  writer.text(fonts.regular, `${form.source.owner} · מולא בתאריך ${formatDate(todayIso(now))}`, 10, MUTED, 8)
  writer.rule()

  for (const step of form.steps) {
    const fields = visibleFields(step, form, values).filter(isAnswerField)
    if (fields.length === 0) continue
    writer.room(60)
    writer.text(fonts.bold, step.title, 13.5, BLACK, 6)
    for (const field of fields) {
      writer.room(40)
      writer.text(fonts.bold, field.label, 9.5, MUTED, 0)
      const value = values[field.id]
      if (field.kind === 'signature' && typeof value === 'string' && isFilled(value)) {
        const bytes = dataUrlBytes(value)
        if (bytes) {
          writer.room(70)
          drawImageInBox(writer.page, await doc.embedPng(bytes), { x: MARGIN, y: writer.y, width: A4.width - 2 * MARGIN, height: 60 })
          writer.y += 68
          continue
        }
      }
      const text = displayValue(field, values, attachments)
      writer.text(fonts.regular, text === '' ? '—' : text, 11.5, text === '' ? MUTED : INK, 8)
    }
    writer.y += 4
    writer.rule()
  }
}

/** Every attached document becomes pages at the end: a photo on a page with its caption, a PDF as it is. */
async function appendAttachments(doc: PDFDocument, fonts: Fonts, input: BuildInput, skipped: BuildResult['skipped']) {
  const { form, values, attachments } = input
  for (const step of form.steps) {
    for (const field of visibleFields(step, form, values)) {
      if (field.kind !== 'files') continue
      const files = attachmentsOf(field, attachments)
      for (const [index, file] of files.entries()) {
        try {
          if (file.mime === 'application/pdf') {
            const source = await PDFDocument.load(file.bytes)
            const copied = await doc.copyPages(source, source.getPageIndices())
            copied.forEach(page => doc.addPage(page))
            continue
          }
          const image = file.mime === 'image/png' ? await doc.embedPng(file.bytes) : await doc.embedJpg(file.bytes)
          const page = doc.addPage([A4.width, A4.height])
          const caption = files.length > 1 ? `${field.label} (${index + 1} מתוך ${files.length})` : field.label
          const captionLines = wrap(fonts.bold, caption, A4.width - 2 * MARGIN, 11)
          captionLines.forEach((line, lineIndex) => {
            drawLine(page, fonts.bold, line, A4.width - MARGIN - widthOf(fonts.bold, line, 11), MARGIN + 11 + lineIndex * 15, 11, BLACK)
          })
          const top = MARGIN + captionLines.length * 15 + 12
          const box = { width: A4.width - 2 * MARGIN, height: A4.height - top - MARGIN }
          const scale = Math.min(box.width / image.width, box.height / image.height, 1.5)
          const width = image.width * scale
          const height = image.height * scale
          page.drawImage(image, { x: (A4.width - width) / 2, y: A4.height - top - height, width, height })
        } catch {
          // A locked or damaged file: the rest of the document is still produced.
          skipped.push({ name: file.name, label: field.label })
        }
      }
    }
  }
}

/** The finished document: the original with the answers written on it, or a summary, then the attachments. */
export async function buildPdf(input: BuildInput): Promise<BuildResult> {
  const { form, assets, now } = input
  const template = form.output.template
  if (template && !assets.template) throw new Error(`The template of form "${form.id}" was not loaded`)
  const doc = template && assets.template ? await PDFDocument.load(assets.template) : await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const fonts: Fonts = {
    regular: drawLeftToRight(await doc.embedFont(assets.regular, { subset: true })),
    bold: drawLeftToRight(await doc.embedFont(assets.bold, { subset: true })),
  }

  const overflow: string[] = []
  const skipped: BuildResult['skipped'] = []
  if (template) await fillTemplate(doc, fonts, input, overflow)
  const summary = form.output.summary ?? 'auto'
  if (summary === 'always' || (summary === 'auto' && !template)) await writeSummary(doc, fonts, input)
  await appendAttachments(doc, fonts, input, skipped)

  doc.setTitle(form.title)
  doc.setProducer('form-to-phone')
  doc.setCreator('form-to-phone')
  doc.setCreationDate(now)
  doc.setModificationDate(now)
  const bytes = await doc.save()
  return { bytes, pages: doc.getPageCount(), overflow, skipped }
}
