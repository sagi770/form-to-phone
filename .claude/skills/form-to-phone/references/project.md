# The project

## Getting it

The template is the public repository `sagi770/form-to-phone`: the engine, this skill and the invented example form, with no organization's form in it. Real forms go in a private repository of their own, made from the template with `scripts/new_project.py`: a form's original document and its recipients belong to the organization. Update this paragraph whenever the template moves or is renamed.

```bash
git clone https://github.com/sagi770/form-to-phone.git && cd form-to-phone
npm ci
npm run typecheck && npm test
npx playwright install chromium     # once on a machine
npm run test:e2e
npm run dev                         # http://localhost:5175
```

If you cannot reach it, say so to the user and ask where their copy is; do not rebuild the engine from memory.

## Map

```
src/
  engine/            everything a form needs, with no knowledge of any particular form
    types.ts           the contract: FormDefinition, fields, conditions, placements
    conditions.ts      which fields apply to these answers
    validate.ts        checks per format, what is missing, which documents were not attached
    format.ts          dates, money, phones, the displayed answer, {field} placeholders, the file name
    draft.ts, useDraft.ts            answers saved in the browser, per form and version, with expiry
    attachments.ts, useAttachments.ts, prepareFile.ts   documents kept in IndexedDB, photos shrunk on the way in
    pdf/visual.ts      logical text to drawing order (the Unicode bidirectional algorithm)
    pdf/text.ts        fitting and wrapping text; the left-to-right guard on the font layer
    pdf/buildPdf.ts    the output: template with placements, or summary, then attachments
    loadAssets.ts      fetches the fonts and the template from the app's own address
    delivery.ts        share sheet, download, mailto, copy
  components/        FieldView (one control per field kind), Layout, Credit
  screens/           Welcome, Step, Review, Finish, Chooser, and the order of screens
  forms/
    registry.ts        every form of the project: one line each
    forms.test.ts      the checks every form gets by being registered; writes samples/<id>.pdf
    example/           an invented form that uses every field kind; the engine's tests stand on it
    <id>/              one folder per real form
  styles/            tokens.css (change the colours here to brand a project), global.css, app.css
  site.ts            the project's name and the credit line
public/
  fonts/             Assistant (OFL), embedded in the PDFs; the license texts of both fonts (the screens' font,
                     IBM Plex Sans Hebrew, comes from the @fontsource package)
  forms/<id>/form.pdf  the originals that answers are written on
e2e/
  helpers.ts         fillStep and fillForm: answer any form from a set of values
  forms.spec.ts      every registered form, from the first screen to the downloaded PDF
  engine.spec.ts     how every form behaves, shown on the example form
  <id>.spec.ts       what is particular to one form
docs/source/<id>/    the document as received, its rendering, the inventory
```

## What is the same for every form, and what is not

Never edited for a form: `src/engine`, `src/components`, `src/screens`, `e2e/helpers.ts`, `e2e/forms.spec.ts`, `e2e/engine.spec.ts`, `src/forms/forms.test.ts`, the tooling.

Edited for a form: its folder under `src/forms/`, one line in `registry.ts`, its files under `public/forms/` and `docs/source/`, its row in the README, optionally its own tests.

Edited for a project (once, when it is created for an organization): `src/site.ts`, the colours in `src/styles/tokens.css`, the README.

## Ports

Dev server 5175, preview and browser tests 4175.
