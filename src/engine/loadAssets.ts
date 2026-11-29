import type { PdfAssets } from './pdf/buildPdf'
import type { FormDefinition } from './types'

async function fetchBytes(path: string): Promise<Uint8Array> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

/** The fonts and the original document, fetched from the app's own address when the output is produced. */
export async function loadAssets(form: FormDefinition): Promise<PdfAssets> {
  const [regular, bold, template] = await Promise.all([
    fetchBytes('/fonts/Assistant-Regular.ttf'),
    fetchBytes('/fonts/Assistant-Bold.ttf'),
    form.output.template ? fetchBytes(form.output.template.src) : Promise.resolve(undefined),
  ])
  return { regular, bold, template }
}
