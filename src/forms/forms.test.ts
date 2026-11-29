import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { allAnswerFields, conditionList } from '../engine/conditions'
import { buildPdf, type PdfAssets } from '../engine/pdf/buildPdf'
import type { Attachment, FormDefinition } from '../engine/types'
import { missingDocuments, problems } from '../engine/validate'
import { FORMS } from './registry'

// These checks run for every form in the registry, so a new form is covered the moment it is added.
// Each form's sample output is also written to samples/ (not kept in git), to be looked at.

const publicFile = (path: string) => new Uint8Array(readFileSync(`public${path}`))

function assetsFor(form: FormDefinition): PdfAssets {
  return {
    regular: publicFile('/fonts/Assistant-Regular.ttf'),
    bold: publicFile('/fonts/Assistant-Bold.ttf'),
    template: form.output.template ? publicFile(form.output.template.src) : undefined,
  }
}

// A 2 x 1 pixel PNG, standing in for a photographed document.
const TINY_PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAC0lEQVR4nGNgAAMAAAYAAVhqyk8AAAAASUVORK5CYII='), c => c.charCodeAt(0))

/** One photo for every document field the sample's answers make visible. */
function sampleAttachments(form: FormDefinition, values: Parameters<typeof missingDocuments>[1]): Attachment[] {
  return missingDocuments(form, values, []).map(({ field }, index) => ({
    id: `sample-${index}`, formId: form.id, fieldId: field.id, name: `${field.id}.png`, mime: 'image/png',
    bytes: TINY_PNG, width: 2, height: 1, addedAt: '2026-01-01T00:00:00.000Z',
  }))
}

describe.each(FORMS)('form $form.id', ({ form, sample, variants = {} }) => {
  const fields = allAnswerFields(form)
  const everyField = form.steps.flatMap(step => step.fields)

  it('has an address-safe id, which is also its folder, and unique step and field ids', () => {
    expect(form.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(existsSync(`src/forms/${form.id}/definition.ts`), `src/forms/${form.id}/definition.ts`).toBe(true)
    const stepIds = form.steps.map(step => step.id)
    expect(new Set(stepIds).size).toBe(stepIds.length)
    const ids = everyField.map(field => field.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('refers only to fields and options that exist', () => {
    const optionsOf = (id: string) => {
      const field = fields.find(candidate => candidate.id === id)
      return field && 'options' in field ? field.options.map(option => option.id) : null
    }
    for (const field of everyField) {
      for (const condition of conditionList(field.showWhen)) {
        expect(fields.map(candidate => candidate.id), `${field.id} depends on ${condition.field}`).toContain(condition.field)
        if ('is' in condition) {
          for (const option of [condition.is].flat()) expect(optionsOf(condition.field), `${field.id}: ${option}`).toContain(option)
        }
      }
    }
    for (const placement of form.output.template?.placements ?? []) {
      expect(fields.map(candidate => candidate.id), `placement of ${placement.field}`).toContain(placement.field)
      if (placement.kind === 'mark') {
        const field = fields.find(candidate => candidate.id === placement.field)
        expect(field?.kind === 'confirm' ? ['yes'] : optionsOf(placement.field), `mark of ${placement.field}`).toContain(placement.option)
      }
    }
    for (const text of [form.output.fileName, form.delivery.subject, ...form.delivery.body]) {
      for (const [, id] of text.matchAll(/\{([\w-]+)\}/g)) expect(fields.map(candidate => candidate.id), text).toContain(id)
    }
  })

  it('has a mark for every option of a question that is marked on the document', () => {
    const marks = (form.output.template?.placements ?? []).filter(placement => placement.kind === 'mark')
    const unmarked: string[] = []
    for (const field of fields) {
      const options = field.kind === 'confirm' ? ['yes'] : 'options' in field ? field.options.map(option => option.id) : []
      const marked = new Set(marks.filter(mark => mark.field === field.id).map(mark => mark.option))
      // A question with no mark at all is written as text, or left to the summary; one marked in part is a slip.
      if (marked.size > 0) unmarked.push(...options.filter(option => !marked.has(option)).map(option => `${field.id}: ${option}`))
    }
    expect(unmarked).toEqual([])
  })

  it('gives every answer of a template form a place on the document', () => {
    if (!form.output.template || form.output.summary === 'always') return
    const placed = new Set(form.output.template.placements.map(placement => placement.field))
    const unplaced = fields.filter(field => field.kind !== 'files' && !placed.has(field.id)).map(field => field.id)
    expect(unplaced).toEqual([])
  })

  it('has a sample that answers every question shown, with nothing wrong', () => {
    expect(problems(form, sample, sampleAttachments(form, sample)).map(problem => `${problem.field.id}: ${problem.message}`)).toEqual([])
    for (const id of Object.keys(sample)) expect(fields.map(field => field.id)).toContain(id)
  })

  it('produces the document from the sample, every answer inside its blank', async () => {
    const attachments = sampleAttachments(form, sample)
    const result = await buildPdf({ form, values: sample, attachments, assets: assetsFor(form), now: new Date(2026, 10, 29, 12) })
    expect(result.overflow).toEqual([])
    expect(result.skipped).toEqual([])

    const produced = await PDFDocument.load(result.bytes)
    const templatePages = form.output.template ? (await PDFDocument.load(publicFile(form.output.template.src))).getPageCount() : 0
    expect(produced.getPageCount()).toBeGreaterThanOrEqual(templatePages + attachments.length + (templatePages === 0 ? 1 : 0))
    for (const placement of form.output.template?.placements ?? []) {
      const page = produced.getPage(placement.page)
      const [left, right] = placement.kind === 'text' ? [placement.x0, placement.x1] : [placement.x, placement.x + ('width' in placement ? placement.width ?? 0 : 0)]
      expect(left, `${placement.field} starts on the page`).toBeGreaterThanOrEqual(0)
      expect(right, `${placement.field} ends on the page`).toBeLessThanOrEqual(page.getWidth())
    }

    mkdirSync('samples', { recursive: true })
    writeFileSync(`samples/${form.id}.pdf`, result.bytes)
  })

  it.each(Object.entries(variants))('produces the "%s" variant as well', async (name, values) => {
    const attachments = sampleAttachments(form, values)
    expect(problems(form, values, attachments).map(problem => `${problem.field.id}: ${problem.message}`)).toEqual([])
    const result = await buildPdf({ form, values, attachments, assets: assetsFor(form), now: new Date(2026, 10, 29, 12) })
    expect(result.overflow).toEqual([])
    mkdirSync('samples', { recursive: true })
    writeFileSync(`samples/${form.id}-${name}.pdf`, result.bytes)
  })
})

describe('the engine', () => {
  // The engine, the controls and the screens serve every form. The moment one of them reaches into a
  // particular form's folder, a new project can no longer be started without that form.
  it('knows no form but the invented example', () => {
    const offenders: string[] = []
    for (const folder of ['src/engine', 'src/engine/pdf', 'src/components', 'src/screens']) {
      for (const file of readdirSync(folder).filter(name => /\.tsx?$/.test(name))) {
        const source = readFileSync(`${folder}/${file}`, 'utf8')
        for (const [, imported] of source.matchAll(/from '[./]+\/forms\/([\w-]+)/g)) {
          if (imported !== 'example' && imported !== 'registry') offenders.push(`${folder}/${file} imports forms/${imported}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })
})
