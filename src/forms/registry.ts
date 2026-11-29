import type { FormDefinition, Values } from '../engine/types'
import { example } from './example/definition'
import { exampleSample } from './example/sample'

export interface RegisteredForm {
  form: FormDefinition
  /** Invented answers that fill the whole form. The tests and `npm run samples` are built on them. */
  sample: Values
  /**
   * The sample with other choices made, by name: the cases the main sample cannot show at once (another
   * option, another set of documents). Each is checked like the sample and written to samples/<id>-<name>.pdf.
   */
  variants?: Record<string, Values>
}

// Every form of this project. Adding a form is: its folder, and one line here.
export const FORMS: RegisteredForm[] = [
  { form: example, sample: exampleSample },
]

export function formById(id: string): FormDefinition | null {
  return FORMS.find(entry => entry.form.id === id)?.form ?? null
}

/** The forms shown on the list at /. */
export const listedForms = () => FORMS.map(entry => entry.form).filter(form => form.listed !== false)
