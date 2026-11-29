# טופס לטלפון

Paper forms turned into a small web app that is filled in on a phone. Each form is a data file; the app walks the person through it step by step and hands back one PDF, the original document with the answers written on it, which they send themselves. There is no server and no database: nothing typed here leaves the phone.

Built on the form-to-phone engine. This README is for the developer and operator.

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

## License

The code is under the MIT License (`LICENSE`). The Assistant font in `public/fonts/` keeps its own license, the SIL Open Font License 1.1 (`public/fonts/Assistant-LICENSE.txt`).
