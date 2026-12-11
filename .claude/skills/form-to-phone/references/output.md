# Putting the answers on the document

## Contents

1. Two kinds of output
2. The template PDF
3. Placements
4. The tuning loop
5. Adjustments that come up every time
6. Attached documents
7. The summary output

## 1. Two kinds of output

- **Template** (the default whenever there is an original): the original document as a PDF, with every answer written on its blank in pen blue and every choice marked. The office gets its own form back. Use it whenever the answers fit the blanks.
- **Summary**: a generated page that lists every step, label and answer. Use it when there is no original worth writing on, or the answers are long free text that no blank can hold.

`output.summary: 'always'` gives both: the filled original, then the summary. Use that when a few answers are too long for their blanks: place the short ones, and let the summary carry all of them (the check that every answer has a place is then skipped).

## 2. The template PDF

The original goes to `public/forms/<id>/form.pdf` and `output.template.src` is `/forms/<id>/form.pdf`. For a Word source it is the PDF that `render_doc.py` (or Word's own "Save as PDF") produced; for a scan it is the picture wrapped in a PDF by `render_doc.py`.

- Use the file as received. Do not retype, re-layout or "clean" the organization's document: the point is that they get back the page they know.
- Everything under `public/` can be downloaded by anyone who has the app's address. That is normally fine for a blank form; if the blank form itself is confidential, say so to the user before deploying.
- A PDF that is locked against changes cannot be written on. `qpdf --decrypt` removes an owner lock when the user has the right to; otherwise fall back to the summary.

## 3. Placements

Coordinates are PDF points from the page's top-left corner, as `pdf_layout.py` prints them. Pages count from 0.

```ts
// Text on a blank: starts at the right end, its last line sits on the baseline.
{ kind: 'text', field: 'name', page: 0, x0: 368.4, x1: 491.5, baseline: 243.3 }
{ kind: 'text', field: 'address', page: 0, x0: 256, x1: 409, baseline: 293.2, maxLines: 2 }
{ kind: 'text', field: 'phone', page: 0, x0: 100, x1: 220, baseline: 300, align: 'left', size: 10 }

// A pen mark, drawn when this option is chosen (or ticked).
{ kind: 'mark', field: 'status', option: 'exempt', page: 0, shape: 'check', x: 502.3, y: 548.5, size: 11 }
{ kind: 'mark', field: 'company', option: 'a', page: 0, shape: 'box', x: 382.6, y: 131.2, width: 97.2, height: 17.2 }

// A drawn signature, fitted into the rectangle.
{ kind: 'image', field: 'signature', page: 1, x: 300, y: 640, width: 180, height: 50 }
```

Start from what the script prints:

```bash
python3 -I <skill>/scripts/pdf_layout.py public/forms/<id>/form.pdf --ts
```

Each blank comes out as a `text` line with the words beside it as a comment, each tick box as a `mark` line. Fill in `field` (and `option`), delete what is not a blank, and paste into the definition.

- **text**: `x0`–`x1` is the blank; the text is right-aligned to `x1` (where a Hebrew writer starts). Default size 11. A long answer first shrinks, down to a comfortable size; with `maxLines: 2` it then breaks into two lines, the last one on the blank and the first above it. When the free space is below the blank and not above it, add `stack: 'down'`: the first line sits on the blank and the rest follow underneath. An answer typed on several lines is written as one run. `align: 'left'` for a form written left to right.
- **mark** shapes: `check` and `cross` are placed at `(x, y)` and are `size` wide: for bullets and tick boxes. The script measures each box by its ink and prints a `check` that fits it. When the paper asks for an X, change the shape to `cross`, set `x` and `y` to the middle of the square, and use about 0.8 of the square's width as `size`. A `confirm` field's mark has `option: 'yes'`. `box` is a rounded frame around printed words: for "choose the relevant one" inside a sentence, where an ellipse would cut through the neighbouring words. `ellipse` for a lone word or number to circle. `underline` draws along the bottom of the rectangle.
- **image**: for a `signature` field. The signature is trimmed to its strokes and stands on the bottom edge of the rectangle, against its right side, so give it a rectangle whose bottom is the signature line (the script prints one for a blank labelled as a signature).

A field with no placement is not written on the template. The checks in `forms.test.ts` fail when an answer field (other than documents) has none, unless the output also has the summary.

## 4. The tuning loop

```bash
npm run samples                                    # writes samples/<id>.pdf from sample.ts
python3 -I <skill>/scripts/pdf_compare.py public/forms/<id>/form.pdf samples/<id>.pdf /tmp/compare.png
python3 -I <skill>/scripts/pdf_compare.py public/forms/<id>/form.pdf samples/<id>.pdf /tmp/zoom.png --dpi 160 --crop 200,120,560,460
```

`/tmp` stands for any folder outside the project: these pictures are for looking at, not for the repository.

Open the picture. The output is on the left, the original on the right. Go blank by blank:

- the answer is on its own blank, not its neighbour's;
- it sits just above the line, not through it and not floating;
- Hebrew reads right to left, numbers and e-mail addresses left to right, brackets face the right way;
- nothing printed is covered;
- each mark is on the option it belongs to. Every option must be looked at once: add `variants` in `registry.ts` (see `definition.md`, section 7) and compare `samples/<id>-<name>.pdf` as well. The free checks fail when a marked question lacks a mark for one of its options, but only your eyes know whether a mark is on the right box.

Adjust the numbers and repeat. Two or three rounds is normal. The test `produces the document from the sample, every answer inside its blank` fails while any answer overflows; the fix is a wider placement, `maxLines: 2`, or a smaller `maxLength` on the field.

## 5. Adjustments that come up every time

- **The blank is shorter than real answers.** If the row is empty beside the blank, move `x0` out into the empty space (a bank's name on a 60-point blank). If it is not, allow two lines, or limit the field's length.
- **Two blanks on one line.** Each gets its own placement; check the long sample answer of one does not reach the other.
- **A lowercase "o" used as a tick bullet** sits low in its line; the script already aims at its middle. A Wingdings square may need `y` moved a point or two.
- **Underscores versus drawn lines.** Word forms use underscores (the script finds them as blanks). Forms from a layout program draw lines; the script lists those as "(drawn line)". A table has no blanks at all: use the cell rectangles it prints, with `x1` a few points inside the cell's right edge and `baseline` a few points above its bottom.
- **A scan.** Nothing is found. Measure on the rendering: at `--dpi 144` one pixel is half a point. Scans are rarely straight; leave more room and check every blank.
- **The date.** The form's date blank gets a `date` field with `defaultToday`; it is written as dd/mm/yyyy.
- **Amounts.** A `money` field is written with a thousands comma and without the currency sign, which is usually printed beside the blank already.

## 6. Attached documents

Every file of a visible `files` field becomes pages after the form: a photo on an A4 page of its own under the field's label, a PDF with all its pages as they are. Photos are shrunk when chosen (to 1800 pixels on the long side, JPEG), so three documents add about half a megabyte. The person therefore sends one file, which is what "send it all together" on such forms asks for.

A file that cannot be read (a locked PDF) is left out, and the finish page lists it under "to attach to the mail separately".

## 7. The summary output

Nothing to configure: with no `template`, the output is the summary. It prints the form's title, the organization, the date of filling, then every step's heading and each visible field's label and answer; a signature is drawn; notes are left out. Look at it once (`npm run samples`, then `render_doc.py samples/<id>.pdf <folder>`): labels that are whole sentences read badly there, and are better shortened in the definition only if the user agrees.
