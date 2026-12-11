---
name: form-to-phone
description: Turn a paper form (a Word or PDF document, a scan, a photo of a page) into a small web app that people fill in on their phone, step by step, and that hands back the original document with the answers written on it, ready to send. Covers reading the document, describing it as data for the form-to-phone engine, placing every answer on the original PDF, attaching documents and signatures, tests, deploying to Vercel and the hand-off prompt. Use this skill whenever the user hands over a form, questionnaire, request or declaration that people fill in by hand or "in Word" and wants it filled from a phone, or says things like "תהפוך את הטופס לאפליקציה", "טופס למילוי בטלפון", "טופס דיגיטלי", "כמו שעשיתי לנוירולוג", "כמו טופס דרישת התשלום", "form to app", even when they only attach the document and say "make this easier to fill". Also use it to add a form to an existing form-to-phone project, to change or deploy one, or to start a project for another organization's forms.
compatibility: Claude Code with a shell. Node 22+, Python 3 with pdfplumber (pip install pdfplumber), Playwright with Chromium for the browser tests. LibreOffice only when the source is a Word document that has to be converted to PDF.
---

# Form to phone

Someone was sent a form: a Word file with blanks, a PDF to print, a page to sign and scan. Filling it means a computer, a printer or a lot of patience. The user wants to send a link instead: the person opens it on a phone, answers a few screens of large fields, attaches a photo of a document, and gets one PDF to send, which is the organization's own form with the answers in their places.

The first of these (a neurologist's questionnaire) took two days to build by hand. The second (a supplier's payment request) took an afternoon, because the parts that repeat were turned into an engine: a form is now a data file, and the screens, the saving, the checks and the PDF come from it. This skill is the method for the next one, and the list of mistakes already paid for.

## What gets delivered

1. **An inventory of the form**: every blank, option and instruction in the document's own words, the places where the document contradicts itself, and what is not known.
2. **The form as data**: a definition file (steps, fields, conditions, where each answer goes on the page) and a sample of invented answers.
3. **The output**: the original document as a PDF with the answers written on it and the attached documents as further pages. For a form with no usable original, a clean summary page instead.
4. **Proof that it works**: the checks every form gets for free, the browser test that fills it from the first screen to the downloaded file, and the sample output looked at beside the original.
5. **A way to use it and to carry on**: the README's table of forms, a deployment when the user wants one, and a prompt for the user's computer when the work must continue there.

## The ideas that make it work

Keep these in view at every decision; they explain most of the rules in the reference files.

- **The recipient changes nothing.** The office that sent the form gets back the same form, filled in, by the same route (usually e-mail). Nobody has to approve a new system, which is why this can exist a day after the form arrived.
- **Nothing leaves the phone.** There is no server and no database. Answers are kept in the browser, the PDF is built in the browser, and the person sends it themselves. A content security policy makes the browser refuse a request to any other address, so this is a fact and not a promise. It is also why an ID number or a bank account can be typed here at all. Do not add a server call, analytics or an external font; if the user wants the form sent automatically, that is a different project and a conversation about privacy first.
- **Their words.** Labels, options and instructions are copied from the document character for character, including its odd phrasing. People fill in a form with the paper beside them, or with a clerk on the phone who is reading the paper; a "clearer" label breaks that. What is unclear becomes a question for the user, never a guess.
- **A form is data.** Adding a form does not add a screen. If the engine cannot express something the form needs (a rating table, a repeating row), extend the engine once, with tests, and use it from the data file.
- **It never pretends.** The welcome page says whose form this is and that this is not their site. Sample answers are invented and look invented.

## Before anything else

1. **Collect the inputs.** The document itself (if none was attached, ask for it once). Who receives the filled form and how (an e-mail address, a person's name). Who fills it in. Which documents are sent with it. If the user forwarded a message that came with the form, read it: it usually says where to send it and what to attach. Open the document now (phase 1's commands), enough to say truthfully what you could read.
2. **Find the project.** Are you inside a form-to-phone project (`src/engine/types.ts` exists)? Then: a form of the same organization as the forms already here is added to this project; a form of a different organization gets a project of its own, made in one command (`scripts/new_project.py`, phase 2). If there is no project on this machine, get the template: `references/project.md`, "Getting it".
3. **Tell the user the plan**, in their language, in three short lists: what you could read in the document; what you will build; what only they can answer (who receives it, whether a field is required, whether the organization knows about this). Then start. Stop only for decisions that are truly theirs.

## The work, phase by phase

Each phase names the reference file to read when you get there. Read `references/pitfalls.md` once before phase 3; it is short and every line in it was paid for.

### 1. Read the document — `references/reading.md`

Render it and look at it (`scripts/render_doc.py`), take its exact words (`scripts/docx_dump.py` for Word, the rendering for a PDF), and take its geometry (`scripts/pdf_layout.py`). Put the original and its rendering in `docs/source/<form id>/` and write `inventory.md` there from `assets/inventory.template.md`.

*Done when* you can name every blank, option and instruction in the document's wording; you know which parts apply only in some cases ("in this case attach…"); and the inventory ends with a real list of contradictions and unknowns.

### 2. Describe the form as data — `references/definition.md`

For another organization, first make the project: `python3 -I <skill>/scripts/new_project.py <this project> <new folder> --name "<name>"`, then `npm ci` and the checks it prints.

Write `src/forms/<id>/definition.ts` (copy the shape of `src/forms/example/`), `sample.ts` with invented answers for every blank, and add one line to `src/forms/registry.ts`. Decide the steps from the document's own headings, pick each field's kind and format, and turn "in this case…" sentences into conditions.

*Done when* `npm run typecheck && npm test` pass (the checks in `src/forms/forms.test.ts` run for the new form by themselves) and every line of the inventory is either a field, a note, or listed as deliberately left out with the reason.

### 3. Put the answers on the document — `references/output.md`

Put the original as a PDF in `public/forms/<id>/form.pdf`, paste the placement lines that `pdf_layout.py --ts` prints, fill in the field names, then loop: `npm run samples`, `scripts/pdf_compare.py` to see the sample beside the original, adjust, again. When the original cannot carry the answers (long free text, a scan too crooked to write on), use the summary output instead, and say so to the user.

*Done when* you have looked at the sample output with your own eyes and every answer sits on its blank, reads the right way round, and covers nothing printed.

### 4. The words around the form

The welcome page (what this is, what to have at hand, how long it takes), the delivery details (recipient, subject, a short message), the file name. Write them in the form's language, plainly, in the plural for Hebrew ("ממלאים", "צרפו"). `references/pitfalls.md` has the Hebrew typography rules. The engine's own interface texts are Hebrew; a form in another language needs them translated first (say so in the plan).

### 5. Verify

```bash
npm run typecheck
npm test                                  # every form: structure, sample, output; plus the engine's own tests
npm run build
npm run test:e2e                          # every form filled from its sample on a phone and a desktop, to the downloaded PDF
SHOTS=docs/screens/<id> npx playwright test forms.spec.ts --project=iphone -g "<id>:"   # this form only, saving a picture of every screen and the PDF the browser produced
```

Then look: the pictures of the welcome page, the longest step, the review and the finish; and the PDF the browser produced (`scripts/render_doc.py docs/screens/<id>/<id>.pdf <folder>`), which is the real thing, built by the browser from typed answers and an attached photo. Add a small `e2e/<id>.spec.ts` and `src/forms/<id>/<id>.test.ts` for what is particular to this form (a condition that matters, a check digit, which documents each case asks for).

*Done when* everything is green, you have looked, and you would be comfortable sending the link to the person who sent the form.

### 6. Hand over — `references/ship.md`

Add the form to the README's table. Send the user the pictures (they are usually on a phone and cannot run the app). Deploy only when the user says where and how public; before a public address or a public repository, raise the two questions in `ship.md` about the organization's document and name. When the work must continue on the user's computer, fill `assets/handoff-prompt.template.md`, save it as `docs/handoff-prompt.md` and show it in the chat.

## Rules that hold throughout

- **Facts come from the document.** The recipient's address, the options, what must be attached. When you assume (that a field is required, that an ID number is an Israeli one), say so in the inventory and in your final message.
- **Never carry one organization's form into another's project.** `new_project.py` leaves the forms behind for this reason.
- **Required means required on paper.** Mark a field required when the paper does, or when the form cannot be processed without it. A paper that marks nothing required and one thing optional means everything else is required.
- **Documents are reminders, not gates, unless the user says otherwise.** A person without the bank letter at hand should still be able to finish and attach it to the mail. When the paper itself says a document is mandatory ("חובה לצרף"), show its sentence as a warning beside the field, keep it a reminder, and put the question to the user in your final message: making it a gate is one word (`required: true`).
- **Commit and push often**, with real messages. Sessions get cut off; what is committed survives.
- **Look at what you build**: the rendering before you start, the sample beside the original, the phone screenshots. A test cannot see a name written across a label.
- **Keep the user informed in their language, briefly**, with pictures at milestones.
- **Do not publish an organization's form or name on your own initiative.** Deployment, visibility and a public repository are the user's decisions.
- **If only part is wanted** (a wording change, one more field, just the deployment), go to that phase; the rules still apply.

## What to expect

A one-page form with a dozen blanks and a few attachments: under an hour from the document to a tested app, most of it reading carefully and looking at the output. In a trial, a fresh session with only this skill turned an unseen one-page Word form (16 blanks, tick boxes, a signature) into a tested form in about a quarter of an hour of machine time; what it tripped on is now in the references. A long questionnaire is mostly typing its words correctly; budget by pages. A field kind the engine lacks adds an hour or two, once.

## Files in this skill

| Read | When |
|---|---|
| `references/reading.md` | Phase 1: kinds of sources, the commands, what to look for, the inventory |
| `references/definition.md` | Phase 2: every part of a definition, field kinds and formats, conditions, steps, the sample, adding a field kind |
| `references/output.md` | Phase 3: the template PDF, placements, the tuning loop, the summary output |
| `references/pitfalls.md` | Before phase 3, and again before verifying |
| `references/ship.md` | Phase 6: README, screenshots, Vercel, moving to its own repository, the hand-off prompt, the final message |
| `references/project.md` | When you need the map of the project, or have to fetch the template |

Scripts are run from the project's folder with the skill's path in front (`python3 -I <skill>/scripts/…`); each prints its usage when run with no arguments. On Windows there is usually no `python3`: the same commands start with `py -3` (or `python`), and `/tmp` in the examples is any folder outside the project.

| Script | What it does |
|---|---|
| `scripts/render_doc.py` | A document (PDF, Word, a photo) as a PDF and one picture per page, to look at |
| `scripts/docx_dump.py` | Every paragraph and table cell of a Word form in reading order: the source for exact wording |
| `scripts/pdf_layout.py` | The text of a PDF line by line with coordinates, every blank and tick box, and with `--ts` ready placement lines |
| `scripts/pdf_compare.py` | The app's sample output and the original side by side in one picture |
| `scripts/new_project.py` | A new project for another organization's forms: the engine and this skill, without the forms of this one |

| Asset | Use |
|---|---|
| `assets/inventory.template.md` | The inventory of a form |
| `assets/handoff-prompt.template.md` | The prompt for the user's computer (Hebrew) |
| `assets/README.template.md` | The README of a new project; `new_project.py` installs it |
