// The contract between a form's data file and the engine. A form is data only: adding one never
// means writing a screen. .claude/skills/form-to-phone/references/definition.md explains every part.

/** A condition on another field's answer. */
export type Condition =
  | { field: string; is: string | string[] }   // a choice holds this option (or one of these); a multi-choice includes it
  | { field: string; filled: true }            // the field has any answer
/** One condition; a list, when all of them must hold; or `any`, when one of them is enough. */
export type Conditions = Condition | Condition[] | { any: Condition[] }

interface FieldBase {
  /** Stable key of the answer. Changing it orphans saved drafts: bump the form's version. */
  id: string
  /** The form's own words for this blank. */
  label: string
  hint?: string
  required?: boolean
  showWhen?: Conditions
}

export type TextFormat = 'plain' | 'email' | 'mobile' | 'phone' | 'idNumber' | 'digits' | 'money'

export interface TextField extends FieldBase {
  kind: 'text'
  format?: TextFormat
  minLength?: number
  maxLength?: number
  /** Offered while typing; any other text is still accepted. */
  suggestions?: string[]
  /** The browser's autofill token (name, street-address, tel, email…). */
  autoComplete?: string
  placeholder?: string
}

export interface LongTextField extends FieldBase { kind: 'longText'; maxLength?: number }

export interface DateField extends FieldBase { kind: 'date'; defaultToday?: boolean }

export interface ChoiceOption {
  id: string
  label: string
  /** What the form says about this option. Shown once it is chosen. */
  detail?: string[]
}

export interface ChoiceField extends FieldBase { kind: 'choice'; options: ChoiceOption[] }

export interface MultiChoiceField extends FieldBase { kind: 'multiChoice'; options: ChoiceOption[] }

/** Documents to attach: photos or PDF files. They become pages of the output file. */
export interface FilesField extends FieldBase { kind: 'files'; maxFiles?: number }

export interface SignatureField extends FieldBase { kind: 'signature' }

/** A single box to tick, whose label is the whole sentence: "I have read the rules and agree". The answer is 'yes' or nothing. */
export interface ConfirmField extends FieldBase { kind: 'confirm' }

/** Text from the form that is not a question: an instruction, a warning. */
export interface NoteBlock {
  kind: 'note'
  id: string
  tone?: 'info' | 'warning'
  title?: string
  paragraphs: string[]
  showWhen?: Conditions
}

export type AnswerField =
  | TextField | LongTextField | DateField | ChoiceField | MultiChoiceField | ConfirmField | FilesField | SignatureField
export type Field = AnswerField | NoteBlock

export interface Step {
  id: string
  title: string
  intro?: string[]
  fields: Field[]
}

/** text, date, choice, confirm ('yes') and signature answers are strings; a multi-choice is the list of ticked option ids. */
export type Values = Record<string, string | string[]>

// Where an answer lands on the original document. Coordinates are PDF points measured from the page's
// top-left corner, exactly as scripts/pdf_layout.py prints them. Pages count from 0.

/** Text written on a blank line: it starts at the right end (x1) and its last line sits on `baseline`. */
export interface TextPlacement {
  kind: 'text'
  field: string
  page: number
  x0: number
  x1: number
  baseline: number
  size?: number
  align?: 'right' | 'left' | 'center'
  /** More than one line is allowed when the text is long. Default 1: shrink to fit. */
  maxLines?: number
  /** Where further lines go. 'up' (default): the last line sits on the blank. 'down': the first does, and the rest follow below it. */
  stack?: 'up' | 'down'
}

/** A pen mark drawn when `option` is the chosen (or a ticked) option of `field`. For a confirm field the option is 'yes'. */
export interface MarkPlacement {
  kind: 'mark'
  field: string
  option: string
  page: number
  /** check and cross are centred on (x, y) and `size` wide; box, ellipse and underline use the rectangle. */
  shape: 'check' | 'cross' | 'box' | 'ellipse' | 'underline'
  x: number
  y: number
  size?: number
  width?: number
  height?: number
}

/** A drawn signature, trimmed to its ink, fitted into the box and standing on the box's bottom edge. */
export interface ImagePlacement {
  kind: 'image'
  field: string
  page: number
  x: number
  y: number
  width: number
  height: number
}

export type Placement = TextPlacement | MarkPlacement | ImagePlacement

export interface OutputSpec {
  /** File name without extension. `{fieldId}` is replaced by that answer. */
  fileName: string
  /** The original document as a PDF under public/, and where each answer goes on it. */
  template?: { src: string; placements: Placement[] }
  /** A generated page listing every answer. Default: only when there is no template. */
  summary?: 'always' | 'never' | 'auto'
}

export interface Delivery {
  recipient: { name: string; email?: string }
  /** Subject and body of the suggested message. `{fieldId}` is replaced by that answer. */
  subject: string
  body: string[]
  /** One line shown above the send buttons: a deadline, "send before the course starts". */
  note?: string
}

export interface FormDefinition {
  /** Also the form's address: /<id>. Lowercase letters, digits and hyphens. */
  id: string
  /** Bump when fields change, so an older saved draft is not loaded into the new shape. */
  version: number
  title: string
  /** Whose form this is and what the source document was. Shown on the welcome page. */
  source: { owner: string; document: string }
  welcome: {
    paragraphs: string[]
    /** What to have at hand before starting. */
    bring?: string[]
    estimate?: string
  }
  steps: Step[]
  output: OutputSpec
  delivery: Delivery
  /** Days a saved draft and its attachments are kept on the device. Default 7. */
  keepDays?: number
  /** false keeps the form off the list at /, while its own address still works. */
  listed?: boolean
}

/** A document the respondent attached, already shrunk and ready for the PDF. */
export interface Attachment {
  id: string
  formId: string
  fieldId: string
  name: string
  mime: 'image/jpeg' | 'image/png' | 'application/pdf'
  bytes: Uint8Array
  /** Pixel size of an image. */
  width?: number
  height?: number
  addedAt: string
}
