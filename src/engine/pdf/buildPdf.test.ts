import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { beforeAll, describe, expect, it } from 'vitest'
import { chain, chainSample } from '../../forms/example/chain'
import { example } from '../../forms/example/definition'
import { exampleSample } from '../../forms/example/sample'
import type { Attachment, FormDefinition, Values } from '../types'
import { buildPdf, type PdfAssets } from './buildPdf'

const read = (path: string) => new Uint8Array(readFileSync(path))
const fonts = { regular: read('public/fonts/Assistant-Regular.ttf'), bold: read('public/fonts/Assistant-Bold.ttf') }
const now = new Date(2026, 10, 29, 12)

// A one-page "paper form" made for these tests: one blank, two tick boxes, a document and a signature.
const paper: FormDefinition = {
  id: 'paper',
  version: 1,
  title: 'טופס נייר',
  source: { owner: 'בדיקה', document: 'דף ריק' },
  welcome: { paragraphs: [] },
  steps: [{
    id: 'only',
    title: 'הכול',
    fields: [
      { kind: 'text', id: 'name', label: 'שם', required: true },
      { kind: 'choice', id: 'kind', label: 'סוג', options: [{ id: 'a', label: 'א' }, { id: 'b', label: 'ב' }] },
      { kind: 'files', id: 'proof', label: 'אישור', showWhen: { field: 'kind', is: 'a' } },
      { kind: 'signature', id: 'signature', label: 'חתימה' },
    ],
  }],
  output: {
    fileName: 'טופס - {name}',
    template: {
      src: '/forms/paper/form.pdf',
      placements: [
        { kind: 'text', field: 'name', page: 0, x0: 300, x1: 500, baseline: 100 },
        { kind: 'mark', field: 'kind', option: 'a', page: 0, shape: 'check', x: 500, y: 150 },
        { kind: 'mark', field: 'kind', option: 'b', page: 0, shape: 'box', x: 400, y: 140, width: 60, height: 18 },
        { kind: 'mark', field: 'kind', option: 'b', page: 0, shape: 'cross', x: 380, y: 150 },
        { kind: 'mark', field: 'kind', option: 'b', page: 0, shape: 'ellipse', x: 300, y: 140, width: 60, height: 18 },
        { kind: 'mark', field: 'kind', option: 'b', page: 0, shape: 'underline', x: 200, y: 140, width: 60, height: 18 },
        { kind: 'image', field: 'signature', page: 0, x: 300, y: 600, width: 200, height: 60 },
      ],
    },
  },
  delivery: { recipient: { name: 'בדיקה' }, subject: 'טופס', body: [] },
}
const answers: Values = { name: 'דנה לדוגמה', kind: 'a', signature: exampleSample.signature }

let assets: PdfAssets
let onePage: Uint8Array

beforeAll(async () => {
  const blank = await PDFDocument.create()
  blank.addPage([595, 842])
  onePage = await blank.save()
  assets = { ...fonts, template: onePage }
})

const file = (fieldId: string, mime: Attachment['mime'], bytes: Uint8Array, name = 'file'): Attachment => ({
  id: `${fieldId}-${name}`, formId: paper.id, fieldId, name, mime, bytes, addedAt: now.toISOString(),
})
const build = (values: Values, attachments: Attachment[] = [], form = paper) => buildPdf({ form, values, attachments, assets, now })

describe('buildPdf', () => {
  it('writes on the original and adds nothing else when no document was attached', async () => {
    const result = await build(answers)
    expect(result).toMatchObject({ pages: 1, overflow: [], skipped: [] })
    expect(result.bytes.byteLength).toBeGreaterThan(onePage.byteLength)
    expect((await PDFDocument.load(result.bytes)).getTitle()).toBe('טופס נייר')
  })

  it('draws only what was answered: an empty form comes out as the original', async () => {
    const empty = await build({})
    const filled = await build(answers)
    expect(filled.bytes.byteLength).toBeGreaterThan(empty.bytes.byteLength + 500)
  })

  it('appends an attached PDF with all its pages, and a photo on a page of its own', async () => {
    const twoPages = await PDFDocument.create()
    twoPages.addPage()
    twoPages.addPage()
    const photo = Uint8Array.from(atob(String(exampleSample.signature).split(',')[1]), char => char.charCodeAt(0))
    const result = await build(answers, [file('proof', 'application/pdf', await twoPages.save()), file('proof', 'image/png', photo, 'photo')])
    expect(result.pages).toBe(4)
  })

  it('draws every kind of mark, each only for its own option', async () => {
    const check = await build({ ...answers, kind: 'a' })
    const others = await build({ ...answers, kind: 'b' })
    expect(others.bytes.byteLength).toBeGreaterThan(check.bytes.byteLength) // four shapes against one
    expect(others.overflow).toEqual([])
  })

  it('leaves out a document of a question that no longer applies', async () => {
    // The document was attached while "a" was chosen; then the answer changed to "b".
    const result = await build({ ...answers, kind: 'b' }, [file('proof', 'application/pdf', onePage)])
    expect(result.pages).toBe(1)
  })

  it('writes nothing that follows from the old answer of a hidden question, on the original or in a summary', async () => {
    const onPaper: FormDefinition = {
      ...chain,
      output: {
        ...chain.output,
        template: {
          src: '/forms/chain/form.pdf',
          placements: [
            { kind: 'mark', field: 'abroad', option: 'yes', page: 0, shape: 'check', x: 500, y: 150 },
            { kind: 'text', field: 'country', page: 0, x0: 300, x1: 500, baseline: 200 },
          ],
        },
      },
    }
    const permit = [file('permit', 'application/pdf', onePage)]
    for (const form of [onPaper, chain]) {
      const { fullName } = chainSample
      const shown = await build(chainSample, permit, form)
      const hidden = await build({ ...chainSample, employed: 'no' }, permit, form)
      const neverAnswered = await build({ fullName, employed: 'no' }, [], form)
      expect(shown.pages).toBe(2)
      expect(hidden.pages).toBe(1)
      expect(hidden.bytes).toEqual(neverAnswered.bytes)
    }
  })

  it('goes on without a damaged file, and says which one', async () => {
    const result = await build(answers, [file('proof', 'application/pdf', new Uint8Array([1, 2, 3]), 'broken.pdf')])
    expect(result.pages).toBe(1)
    expect(result.skipped).toEqual([{ name: 'broken.pdf', label: 'אישור' }])
  })

  it('reports an answer too long for its blank instead of hiding it', async () => {
    const result = await build({ ...answers, name: 'שם ארוך במיוחד '.repeat(12) })
    expect(result.overflow).toEqual(['name'])
  })

  it('writes an answer typed on several lines as one run on a one-line blank', async () => {
    const result = await build({ ...answers, name: 'דנה\nלדוגמה' })
    expect(result.overflow).toEqual([])
  })

  it('lets a long answer continue below the blank when the placement says so', async () => {
    const down: FormDefinition = structuredClone(paper)
    Object.assign(down.output.template!.placements[0], { maxLines: 3, stack: 'down' })
    const result = await build({ ...answers, name: 'שם ארוך במיוחד '.repeat(4) }, [], down)
    expect(result.overflow).toEqual([])
  })

  it('refuses to build a template form without its original', async () => {
    await expect(buildPdf({ form: paper, values: answers, attachments: [], assets: fonts, now })).rejects.toThrow(/template/)
  })

  it('adds a summary page after the original when the form asks for one', async () => {
    const result = await build(answers, [], { ...paper, output: { ...paper.output, summary: 'always' } })
    expect(result.pages).toBe(2)
  })

  it('writes a summary for a form with no original, and more pages when the answers are long', async () => {
    const short = await buildPdf({ form: example, values: exampleSample, attachments: [], assets: fonts, now })
    expect(short.pages).toBeGreaterThanOrEqual(1)
    const long = await buildPdf({ form: example, values: { ...exampleSample, notes: 'שורה ארוכה של הערות. '.repeat(400) }, attachments: [], assets: fonts, now })
    expect(long.pages).toBeGreaterThan(short.pages)
  })
})
