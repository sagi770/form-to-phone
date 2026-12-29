# Describing a form as data

## Contents

1. The files of a form
2. The definition, part by part
3. Field kinds and formats
4. Conditions
5. Deciding the steps
6. Required, optional, reminded
7. The sample
8. Changing a form that people already use
9. When the engine lacks a kind of field

The types are in `src/engine/types.ts`; this file explains how to use them. `src/forms/example/definition.ts` uses every kind of field once and is the shape to copy.

## 1. The files of a form

```
src/forms/<id>/definition.ts     the form: steps, fields, conditions, output, delivery
src/forms/<id>/sample.ts         invented answers for every blank
src/forms/<id>/<id>.test.ts      checks particular to this form (optional, recommended)
src/forms/registry.ts            one line: { form, sample }
public/forms/<id>/form.pdf       the original as a PDF, when answers are written on it
docs/source/<id>/                the document as received, its rendering, the inventory
e2e/<id>.spec.ts                 browser checks particular to this form (optional)
```

The folder name, the `id` in the definition and the address `/<id>` are the same word: lowercase letters, digits and hyphens.

## 2. The definition, part by part

```ts
export const myForm: FormDefinition = {
  id: 'supplier-request',            // the address, the folder name, the key of saved drafts
  version: 1,                        // see section 8
  title: 'דרישת תשלום ופתיחת ספק',     // the document's title, without "טופס"
  source: {
    owner: 'שם הארגון כפי שהוא כתוב בטופס',
    document: 'טופס דרישת תשלום ופתיחת ספק (PDF)',   // completes "זו גרסה למילוי בטלפון של …"
  },
  welcome: {
    paragraphs: ['…'],               // what this is and what comes out at the end; two short paragraphs
    bring: ['…'],                    // what to have at hand: the documents the form asks for
    estimate: 'המילוי לוקח כ־3 דקות.',
  },
  steps: [ … ],
  output: { fileName: 'דרישת תשלום - {name}', template: { src: '/forms/supplier-request/form.pdf', placements: [ … ] } },
  delivery: {
    recipient: { name: 'שם', email: 'address@example.org' },
    subject: 'דרישת תשלום - {name}',
    body: ['שלום,', 'מצורף הטופס.', '{name}'],
    note: 'את הטופס שולחים עד שבוע לפני תחילת החוג.',   // optional: one line above the send buttons, for a deadline
  },
  keepDays: 7,                       // how long a draft and its documents stay on the device
}
```

`{fieldId}` inside `fileName`, `subject` and `body` is replaced by that answer as it is displayed. The welcome page adds by itself the paragraph about the details staying on the device and the line saying this is not the organization's site; do not repeat them.

`listed: false` keeps a form off the list at `/` while `/<id>` still works. When a project lists exactly one form, the bare address opens it.

## 3. Field kinds and formats

Every field has `id`, `label` (the document's words), and optionally `hint`, `required`, `showWhen`.

| kind | The answer | Use for | Extra settings |
|---|---|---|---|
| `text` | one line | names, numbers, addresses | `format`, `minLength`, `maxLength`, `suggestions`, `autoComplete`, `placeholder` |
| `longText` | several lines | "describe…", remarks | `maxLength` |
| `date` | a date (shown dd/mm/yyyy) | every date blank | `defaultToday` for "date of filling" |
| `choice` | one option | tick one, circle one, yes/no | `options: [{ id, label, detail? }]` |
| `multiChoice` | any number of options | "tick all that apply" | the same options |
| `confirm` | ticked or not | a lone box before a sentence: "I have read the rules and agree" | — |
| `files` | photos or PDFs | "attach…" | `maxFiles` |
| `signature` | a drawn signature | a signature line | — |
| `note` | no answer | an instruction or warning from the document | `tone: 'info' \| 'warning'`, `title`, `paragraphs` |

`text` formats decide the phone keyboard, the check and how the answer is written:

| format | Accepts | Written as |
|---|---|---|
| `plain` (default) | anything | as typed |
| `email` | an address with a domain | as typed |
| `mobile` | an Israeli mobile, typed any way (`+972`, hyphens) | `050-1234567` |
| `phone` | any Israeli number | `03-1234567` |
| `idNumber` | 5 to 9 digits with a valid Israeli check digit | as typed |
| `digits` | digits only (use `minLength`/`maxLength`) | as typed |
| `money` | an amount above zero, commas and ₪ allowed, and a decimal comma too, such as `2500,50` | `2,500` or `2,500.50` |

Guidance:

- A label is the printed words without the colon that ends them. A `confirm` field's label is the whole sentence; it gets no "(לא חובה)" beside it, because a consent that may be skipped says so in its own words.
- An option's `detail` is a list of paragraphs, each a string.
- Use `maxLength` on every text that lands on a blank of the original; the blank is only so wide. The output shrinks and wraps, but not without limit, and the sample test fails on an answer that does not fit.
- `suggestions` offers a list while typing and accepts anything else. Use it for a blank with common answers (a bank's name) only with names you are sure of.
- `autoComplete` (`name`, `street-address`, `email`, `tel`) lets the phone fill in what it knows. Leave it out for an ID number or an account.
- An option's `detail` is what the document says about that option ("in this case attach…"). It appears when the option is chosen, which is exactly when it matters.
- Do not add a check the paper does not imply. A branch number is "digits", not "three digits", unless the form says so.
- An ID number that may be a passport or a company number is `plain` or `digits`, not `idNumber`.

## 4. Conditions

`showWhen` hides a field or a note until another answer calls for it:

```ts
showWhen: { field: 'status', is: 'exempt' }                        // that option is chosen (or ticked)
showWhen: { field: 'status', is: ['authorized', 'exempt'] }        // one of these
showWhen: { field: 'other', filled: true }                         // anything was answered
showWhen: [{ field: 'status', is: 'none' }, { field: 'company', is: 'a' }]   // all of them
showWhen: { any: [{ field: 'illness', is: 'yes' }, { field: 'medicine', is: 'yes' }] }   // one is enough ("if you ticked yes in one of the questions")
```

A hidden field is not asked, not required, not written on the document, and a document attached to it is left out of the output. So turn every "in this case" of the paper into a condition: a person then sees only the documents their case needs.

The old answer of a hidden field doesn't count, neither in another condition nor in `{fieldId}`. It is kept, and counts again when the field is shown again.

Text that depends on an earlier answer (a reference number per company) is two notes with opposite conditions.

## 5. Deciding the steps

One step per heading of the document, in the document's order. Where the document has no headings, group by what a person looks up together: who I am, what I ask for, bank details, declarations. Three to seven fields a step; a step that scrolls for long on a phone is two steps. The opening sentence of a form ("To: … Date: … I request…") is a step of its own.

Step titles are the document's headings, without the colon. A step may have an `intro` of a line or two; long instructions belong in notes beside the field they concern.

When a heading is itself the question ("הקבוצה המבוקשת", followed by three boxes), give the field the heading's words as its label too: the screen and the review page then show them once, as the heading.

## 6. Required, optional, reminded

- `required: true`: the document cannot be produced without it. The review page lists what is missing, by step, with a link to each.
- No `required`: the label shows "(לא חובה)".
- `files` are different on purpose. Leave them without `required` unless the user says the form is worthless without the document: the review and finish pages then list what was not attached, under "to attach to the mail separately", and the person can still finish. When the paper says the document is mandatory, add its sentence as a `warning` note beside the field and ask the user whether it should block; do not decide it alone.

A step never blocks on an empty field; only on a wrong one (a mistyped ID number). People skip ahead and come back.

## 7. The sample

`sample.ts` holds one invented answer for every field that its own answers make visible. It drives the unit checks, `npm run samples`, and the browser test, so it should look like a real person filled the form, with realistic lengths: a long street address shows whether the blank is wide enough.

- Invent everything. `ישראל ישראלי`, `israel@example.co.il`, `0501234567`; `123456782` is a made-up ID number that passes the check digit. Never a real person's details, including the user's.
- Choose the option that shows the most (the one with attachments and a note).
- Dates are `yyyy-mm-dd`; a multi-choice is a list of option ids; a ticked `confirm` is `'yes'`; a signature is `SAMPLE_SIGNATURE`, imported from `src/forms/example/sample.ts` (a scribble that can be seen, so its place on the page can be judged).
- One sample cannot show every option. Add `variants` beside the sample in `registry.ts`: the sample with another choice made, by name (`{ healthy: { ...sample, illness: 'no' } }`). Each is checked like the sample and written to `samples/<id>-<name>.pdf`.

## 8. Changing a form that people already use

Saved drafts are keyed by `id` and `version`. Bump `version` whenever a field is added, removed, renamed or changes kind: an older draft is then simply not found, instead of being loaded into the new shape. A change of wording alone needs no bump.

## 9. When the engine lacks a kind of field

First try to express it with what exists: a rating of 0–3 is a `choice` with four options; "other: ____" is a `text` shown by a condition. If the form has many of them (a table of eighty ratings), a new kind is right. Add it in this order, each with a test:

1. `src/engine/types.ts`: the field type, added to `AnswerField`.
2. `src/engine/validate.ts` (`fieldError`, `isAnswered`) and `src/engine/format.ts` (`displayValue`).
3. `src/components/FieldView.tsx`: the control, with a tap target of at least 48 px and no typing where tapping will do.
4. `src/engine/pdf/buildPdf.ts`: how it is written on a template and in the summary.
5. `e2e/helpers.ts` (`fillStep`): how the browser test answers it.
6. `src/forms/example/`: use it once, so every later change is tested against it.

Then update the table in section 3.
