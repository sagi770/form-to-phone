# Reading the document

## Contents

1. What you may be handed
2. The commands
3. What to look for
4. The inventory

## 1. What you may be handed

| Source | Words come from | Geometry comes from | The template PDF is |
|---|---|---|---|
| A PDF made by Word or a layout program (has selectable text) | the rendering, typed carefully, checked against `pdf_layout.py`'s lines | `pdf_layout.py` | the PDF itself |
| A Word file (`.docx`) | `docx_dump.py` | `render_doc.py` turns it into a PDF, then `pdf_layout.py` on that PDF | the converted PDF |
| An old Word file (`.doc`) | convert to PDF first; then as a PDF. If the wording matters and LibreOffice is at hand, also convert to `.docx` (`soffice --headless --convert-to docx`) and dump that | as above | the converted PDF |
| A scan or a photo (no selectable text) | read it off the picture | measured by eye on the rendering: points = pixels × 72 ÷ dpi | `render_doc.py` wraps the picture in an A4 PDF |

When the user has the Word file and you only got a PDF of it, the PDF is enough. When they only have paper, ask for a flat, straight photo of each page.

A conversion by LibreOffice can break lines differently from Word. Look at the rendering; if a table collapsed, text overlaps, or a Hebrew page hugs the wrong margin, ask the user to open the file in Word and "Save as PDF", and work from that. `docx_dump.py` says which program last saved the file, which tells you whose rendering the office itself sees.

## 2. The commands

Run from the project's folder. `<skill>` is this skill's folder. On Windows `python3` is usually missing or a Store stub that only prints an advertisement: start the same commands with `py -3`.

```bash
mkdir -p docs/source/<id>
mv "<the document>" docs/source/<id>/                       # the original lives here, under its own name, and nowhere else in the project

python3 -I <skill>/scripts/render_doc.py "docs/source/<id>/<document>" docs/source/<id> --dpi 110
#   → <name>-1.png, -2.png … (LOOK at them) and, for a Word file, <name>.pdf

python3 -I <skill>/scripts/docx_dump.py "docs/source/<id>/<document>.docx"      # Word only: the exact words
python3 -I <skill>/scripts/pdf_layout.py "docs/source/<id>/<name>.pdf"           # lines, blanks, tick boxes, with coordinates
```

`pdf_layout.py` turns the PDF's stored (drawn) order of Hebrew back into reading order well enough to recognise every label, but a word can come out split or a full stop misplaced. Treat its lines as a map of the page, and the rendering (or the Word dump) as the wording.

## 3. What to look for

Read the document three times, for three different things.

**The blanks.** Every underscore run, dotted leader, empty table cell, tick box, "circle the right one", date and signature line. For each: the words printed beside it, exactly. A sentence with two blanks ("אבקש לקבל סכום בסך ____ ₪ עבור ____") is two fields; the words between them become the labels and hints.

**The instructions.** Sentences that are not questions but change what is asked: "in this case attach…", "choose the relevant company", "please attach a bank confirmation", "a certificate of kind X will not be accepted". Each one becomes a hint, an option's detail, a note, or a condition. Highlighted, bold and underlined ones are the ones the office keeps having to repeat on the phone: they must be impossible to miss in the app.

**The frame.** Whose form it is (letterhead, footer), to whom it is addressed, who signed it, a version or date, where it says to send it. The message the form arrived with often holds what the form does not: the address to send to, the deadline, the list of attachments.

Also note what the paper cannot do and the app can: a number that can be checked (ID check digit, a phone's length), a choice that decides which documents are needed, a reference number that depends on an earlier answer.

## 4. The inventory

Write `docs/source/<id>/inventory.md` from `assets/inventory.template.md`. It is short and it is the contract for the definition:

- one line per blank, in the document's order, with its exact label, what kind of answer it takes, and whether the paper marks it required;
- one line per instruction, with where it will appear in the app;
- **contradictions**, between the document and the message it came with, and inside the document (a name spelled two ways, "attach both" in one place and "one of" in another). Keep each wording where it is printed and list the contradiction; do not silently pick one;
- **unknowns**: what you assumed and what only the user or the organization can say.

Then tell the user the two or three unknowns that matter, and carry on with the rest.
