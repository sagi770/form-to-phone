# form-to-phone

Paper forms (a Word file, a PDF, a scan) turned into a small web app that is filled in on a phone, step by step, and hands back the original document with the answers written on it. A form is a data file; the screens, the saving, the checks and the PDF come from the engine. There is no server: nothing typed here leaves the phone. Everything on screen is Hebrew, right to left.

## Commands

```bash
npm run dev          # http://localhost:5175
npm run typecheck    # app and tooling
npm test             # Vitest: the engine, the screens, and every registered form
npm run samples      # writes samples/<form>.pdf from each form's invented answers, to look at
npm run build        # typecheck + production bundle
npm run test:e2e     # Playwright: every form filled on iPhone, Android and desktop sizes, to the downloaded PDF
SHOTS=<folder> npx playwright test forms.spec.ts --project=iphone   # the same, saving a picture of every screen
```

## Read before changing things

- `.claude/skills/form-to-phone/SKILL.md`: the method for turning a document into a form, start to deployment. Adding or changing a form starts there.
- `.claude/skills/form-to-phone/references/project.md`: the map of the code, and what is edited per form, per project, or never.
- `.claude/skills/form-to-phone/references/pitfalls.md`: short, and every line was paid for.
- `README.md`: the forms in this project, where the data goes, deployment.

## Rules that keep it honest and working

- **A form is data.** Adding a form means a folder under `src/forms/` and one line in `src/forms/registry.ts`. If a form needs something the engine cannot express, extend the engine once, with tests, and use it from the `example` form too.
- **Their words.** Labels, options and instructions are copied from the document character for character. Do not reword, and do not invent an option or a check the paper does not imply.
- **Nothing leaves the phone.** No server call, no analytics, no external font or script. The built page carries a content security policy (`vite.config.ts`) and the browser tests fail on any request to another address. Do not loosen either.
- **The engine knows no form.** `src/engine`, `src/components` and `src/screens` never import from a real form's folder; their tests stand on `src/forms/example/` only.
- **Dates, money, phones, file names** go through `src/engine/format.ts`. Never take a day from `toISOString()` (it is the UTC day).
- **Text written into a PDF** goes through `src/engine/pdf/visual.ts` and a font prepared with `drawLeftToRight`. Never reverse a string by hand.
- **CSS is global**: name classes after their part, use the tokens in `src/styles/tokens.css` and logical properties only (`inline-start`, never `left`).
- **Invented people only** in samples, tests and screenshots. `123456782` is a made-up ID number that passes the check digit.
- **Tests sit next to the code.** After a change run `npm run typecheck && npm test`; before a deployment run `npm run test:e2e`. After touching the output, run `npm run samples` and look at the PDF beside the original (`scripts/pdf_compare.py` in the skill).
- **It says whose form it is and that it is not their site**, on every welcome page. Deployment, a public address and a public repository are the owner's decisions.
