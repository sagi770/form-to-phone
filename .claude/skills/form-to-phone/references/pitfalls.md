# Pitfalls

Each of these cost time once. Read the list before placing answers on a document, and again before you call a form done.

## Hebrew and direction

- **A PDF has no right-to-left.** Text is stored in the order it is drawn. Extracted Hebrew therefore reads backwards (`pdf_layout.py` turns it back, roughly), and text we write must be handed over already reordered. `src/engine/pdf/visual.ts` does that with the Unicode algorithm; never reverse a string by hand, it breaks every number and bracket inside it.
- **The font library reverses Hebrew on its own.** fontkit guesses the script from the first letter and flips the whole run, digits included, so "הרצל 12" came out as "הרצל 21". `drawLeftToRight` in `src/engine/pdf/text.ts` turns that off, and a test in `text.test.ts` fails if a library update brings it back. If Hebrew in the output is suddenly mirrored, look there first.
- **`dir="auto"` moves a value to the other edge.** A phone number or e-mail in a right-to-left list jumps to the left. Wrap the value in `<bdi>` instead: it keeps its own order and stays where the Hebrew values are.
- **Inputs for numbers and addresses are `dir="ltr"` with the text aligned to the start edge**, so typing is natural and the column of fields stays even. The engine does this by format; do not set direction in a definition.
- **Typography in Hebrew text you write**: gershayim ״ and geresh ׳ (not " and ') in running text, maqaf ־ between a prefix letter and a number or Latin word (כ־3, ב־PDF), plural address (ממלאים, צרפו). Text copied from the document stays exactly as printed, straight quotes included.

## The document's words

- **Do not improve the form's wording.** "כתובת מלא" stays "כתובת מלא". A label is matched by eye against the paper.
- **A document can contradict itself** (a company's name spelled two ways on one page). Keep each spelling where it is printed and list it in the inventory.
- **Words taken from a PDF can be subtly wrong**: a split word, a missing final letter form, a quote mark of another kind. Compare each label with the rendering before you move on.
- **Instructions hide in highlights.** The yellow line is the one people miss on paper. It must be a hint or a note beside the field it concerns, not a paragraph on the welcome page.

## Dates, numbers, names

- **Never take a day from `toISOString()`**: it is the UTC day, and before 2 or 3 in the morning in Israel that is yesterday. `todayIso` in `src/engine/format.ts` reads the device's own calendar.
- **File names with Hebrew** are fine on every phone and computer, but a container with no locale writes them as `download`. `playwright.config.ts` gives the test browser a UTF-8 locale for this reason; if a download test fails on the name alone on a new machine, check the locale before the code.
- **The sample's ID number must pass the check digit** (`123456782`), or the sample test fails on your own sample.

## The browser

- **Nothing may call another address.** The built page carries a content security policy (`vite.config.ts`) that allows only its own origin. An external font, an analytics script or an API call will be refused by the browser, silently on the page and loudly in the console. That is the design; the browser test also fails on any outside request.
- **The policy exists only in the built app.** `npm run dev` has none (the dev server needs inline scripts), so "it works in dev" proves nothing about it. The browser tests run against the build.
- **A phone can reload the page when the camera opens.** That is why answers are saved on every change and documents are kept in IndexedDB, not in memory. After changing anything in saving, run the reload test on the phone profile.
- **The browser's own date field ignores the test locale.** It follows the browser's interface language, so screenshots showed dates the American way. On Linux that language is the `LANGUAGE` variable (`playwright.config.ts` sets it; the `--lang` flag does nothing there). On a real phone the field follows the phone.
- **Inputs must be at least 16 px**, or iPhones zoom the page on focus. The tokens already ensure it; do not shrink a field to fit a design.
- **The share sheet gets the file only.** Passing a title or text beside the file makes some apps send the text and drop the file. And nothing can pre-fill the recipient of a shared file, which is why the finish page shows the address with a copy button; a `mailto:` link can carry the address, subject and text but never the file. Both limits are the platform's; do not promise the user otherwise.
- **The PDF library is most of the app's weight.** It is loaded only on the finish page (`await import` in `FinishScreen.tsx`). Importing `buildPdf` from a screen that opens earlier puts it back in the first load.

## Tests

- **Playwright empties `test-results/` at every run.** Sample outputs therefore go to `samples/`, and screenshots to wherever `SHOTS` points. Do not keep anything you want in `test-results/`.
- **Two questions on one step with the same options** ("כן" and "לא" twice) must be told apart. `fillStep` looks options up inside their own question; in a form's own spec do the same (`page.locator('[aria-labelledby="field-<id>-label"]').getByRole('radio', …)`).
- **`fillStep` attaches a photo to every document field** it sees. To test the reminders for missing documents, pass `{ attach: false }`.
- **The example form stays registered.** The engine's unit and browser tests open `/example`. It is unlisted, so it never shows on the list; do not remove its line from `registry.ts`.
- **`getByText` with a label that is also part of an option's text** matches twice. Use `exact: true`, a role (`radio`, `button`, `heading`), or a pattern anchored at the start.
- **A new form with a new kind of interaction** needs `fillStep` in `e2e/helpers.ts` taught how to do it once; after that every form gets it.
- **The sample decides what is tested.** A sample that picks the option with no attachments never exercises the attachment pages. Pick the richest case, and cover the other cases in the form's own test.

## Privacy

- **Sensitive answers live in the browser's storage until they expire** (`keepDays`, 7 by default) or the person taps "מחיקת הפרטים מהמכשיר". Do not raise `keepDays` casually, do not log answers to the console, and do not put answers in the address (the address is kept in history and sent to the server).
- **Everything under `public/` is public**, the blank original included.
- **A real person's details must never appear** in a sample, a test, a screenshot or a commit, including the user's own when they try the app in front of you.
