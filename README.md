# טופס לטלפון

Paper forms turned into a small web app that is filled in on a phone. Each form is a data file; the app walks the person through it step by step and hands back one PDF, the original document with the answers written on it, which they send themselves. There is no server and no database: nothing typed here leaves the phone.

This repository is the template: the engine, a Claude Code skill that turns a document into a form, and one invented example form. This README is for the developer and operator.

## Start with a form of your own

You need [Claude Code](https://claude.com/claude-code), Node 22 or newer, and Python 3 with pdfplumber (`pip install pdfplumber`). LibreOffice is needed only when the form is a Word file that has to be converted to PDF.

1. Clone this repository and run `npm ci`, then `npm run typecheck && npm test` to see that the copy is whole.
2. Open Claude Code in the folder, hand it the form (a PDF, a Word file, a scan or a photo of the page) and ask for it to be turned into a form that is filled in on a phone. In Hebrew: "תהפוך את הטופס הזה לטופס שממלאים בטלפון".
3. The `form-to-phone` skill in `.claude/skills/` takes it from there: it reads the document, describes it as data, places every answer on the original, runs the checks and shows you pictures of the result. It stops for what only you know: who receives the filled form, which fields are required, whether the organization knows about this.
4. Put it online when you decide to (see "Deploying"), and send the link.

A real form belongs in a private repository of its own, not in a public copy of this one: its original document and its recipients belong to the organization. The skill makes that project for you (`scripts/new_project.py`).

The story behind it, in Hebrew: [הטופס הראשון לקח יומיים. השני, פחות משעה.](https://x-technologies.co.il/blog/second-form-pdf-to-phone-app)

## Forms in this project

| Address | Form | Whose | Source | Output | Sent to |
|---|---|---|---|---|---|
| `/example` | הרשמה לסדנה | invented | none: it demonstrates every field kind | a summary page | nobody |

Add a row for every form. The example form is not listed at `/`, only its own address answers. Keep it registered: the engine's unit and browser tests stand on it.

## Run and test

```bash
npm ci
npm run dev          # http://localhost:5175
npm run typecheck
npm test             # unit and component tests; every registered form is checked
npm run samples      # writes samples/<form>.pdf from each form's invented answers
npm run build
npx playwright install chromium   # once on a machine
npm run test:e2e     # every form filled on a phone and a desktop, to the downloaded PDF
```

## Adding a form

Give Claude Code the document in this folder and ask for it to be turned into a form; the `form-to-phone` skill in `.claude/skills/` holds the method. By hand: `src/forms/<id>/definition.ts` and `sample.ts` (copy `src/forms/example/`), one line in `src/forms/registry.ts`, the original PDF in `public/forms/<id>/form.pdf`.

## Where the data goes

1. **On the person's device.** Answers are saved in the browser as they are typed, and attached documents in the browser's database, so a refresh or a trip to the camera loses nothing. Both are removed after 7 days, or at once with "מחיקת הפרטים מהמכשיר".
2. **Nowhere else.** The PDF is built in the browser. The page may only talk to its own address (a content security policy, set in `vite.config.ts`), and the browser tests fail on any request elsewhere.
3. **To the recipient, by the person's own hand.** They share or download the file and send it from their own mail.

No analytics, no cookies, no external fonts.

## Deploying

A static site on Vercel; no environment variables. See `.claude/skills/form-to-phone/references/ship.md`, including the two questions to settle before an address or a repository becomes public.

## Rather have it done for you?

Turning a form into a link is also a service I give: you send the document and get back the address, tested. Write to me, Sagi Tawil, through [x-technologies.co.il/contact](https://x-technologies.co.il/contact).

## License

The code is under the MIT License (`LICENSE`). The two fonts keep their own license, the SIL Open Font License 1.1. Assistant, which is embedded in the PDFs, is in `public/fonts/` (`public/fonts/Assistant-LICENSE.txt`). IBM Plex Sans Hebrew, the font of the screens, comes from the `@fontsource/ibm-plex-sans-hebrew` package (`public/fonts/IBMPlexSansHebrew-LICENSE.txt`).
