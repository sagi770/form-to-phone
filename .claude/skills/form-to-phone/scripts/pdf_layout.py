#!/usr/bin/env python3
"""Where everything sits on a PDF form: its text line by line, and every place an answer can go.

    python3 -I pdf_layout.py <form.pdf> [--page N] [--ts]

For each page it prints
  - the size of the page in points;
  - every line of text, top to bottom, with the coordinates of its ends;
  - every BLANK: a run of underscores or dots, or a drawn line with nothing printed on it;
  - every BOX: a bullet or a small square that a person would tick, measured by its ink, with the words
    that belong to it, and each cell of a drawn table.

Coordinates are PDF points measured from the top-left corner of the page, the same numbers the
form's `placements` use. With --ts each blank and box is also printed as a ready placement line to
paste into the definition (the field name is yours to fill in).

Hebrew in a PDF is stored the way it is drawn, left to right, so raw extraction reads backwards. The
lines printed here are turned back into reading order, well enough to recognise every label. They
are NOT the source for the form's wording: copy wording from the Word file (docx_dump.py) when there
is one, and otherwise read it off the rendering (render_doc.py) and type it carefully.

Needs pdfplumber (pip install pdfplumber).
"""
import re
import sys

try:
    import pdfplumber
except ImportError:
    sys.exit('pdfplumber is missing. Install it with: pip install pdfplumber')

HEBREW = re.compile(r'[֐-׿יִ-ﭏ]')
BLANK_RUN = re.compile(r'^[_.…]+$')
MIN_BLANK_WIDTH = 15
# Bullets and squares a person ticks: plain ones, and the Wingdings shapes Word uses for them.
TICK_GLYPHS = set('o○◯□☐❑❏▢◻⬜') | {chr(code) for code in (0xF06F, 0xF0A8, 0xF071, 0xF0A1)}


def logical(word: str) -> str:
    """A word as it is read. A word with Hebrew in it was stored reversed. Brackets are stored as the
    characters that were typed, not as the shapes that are drawn, so they need no mirroring."""
    if not HEBREW.search(word):
        return word
    # Digits inside a reversed word (rare) are put back in their own order.
    flipped = word[::-1]
    return re.sub(r'\d[\d.,/-]*\d|\d', lambda match: match.group(0)[::-1], flipped)


def rows_of(words):
    """Words grouped into printed lines by their vertical position."""
    rows = []
    middle = lambda item: (item['top'] + item['bottom']) / 2
    for word in sorted(words, key=lambda item: (middle(item), item['x0'])):
        for row in rows:
            if abs(middle(row[0]) - middle(word)) <= 4:
                row.append(word)
                break
        else:
            rows.append([word])
    return rows


def in_rtl_line(word: str) -> str:
    """A number or Latin word inside a Hebrew line keeps its own order, but a bracket or comma drawn at
    its left end comes after it in reading order: "16:00)" is stored as ")16:00"."""
    if HEBREW.search(word):
        return logical(word)
    lead = re.match(r'^([)\]}.,:;!?]+)(.+)$', word)
    if lead:
        word = lead.group(2) + lead.group(1)
    trail = re.match(r'^(.+?)([(\[{]+)$', word)
    if trail:
        word = trail.group(2) + trail.group(1)
    return word


def read_words(words, rtl):
    ordered = sorted(words, key=lambda item: -item['x1'] if rtl else item['x0'])
    return ' '.join(in_rtl_line(word['text']) if rtl else word['text'] for word in ordered)


def read_row(row):
    """The line in reading order: right to left when it holds Hebrew."""
    rtl = any(HEBREW.search(word['text']) for word in row)
    return read_words(row, rtl), rtl


def ink_box(page, word):
    """Where the glyph's ink really is. A character's box is its whole line height; a tick square or a
    bullet fills only part of it, and a mark aimed at the box's middle lands low."""
    pad = 1.5
    box = (max(0, word['x0'] - pad), max(0, word['top'] - pad), min(page.width, word['x1'] + pad), min(page.height, word['bottom'] + pad))
    try:
        picture = page.crop(box).to_image(resolution=288).original.convert('L')
    except Exception:
        return None
    dark = picture.point(lambda value: 255 if value < 150 else 0).getbbox()
    if not dark:
        return None
    scale = 72 / 288
    return (box[0] + dark[0] * scale, box[1] + dark[1] * scale, box[0] + dark[2] * scale, box[1] + dark[3] * scale)


def merge_blanks(row):
    """Neighbouring underscore or dot words are one blank. A lone full stop is not a blank."""
    runs = []
    for word in sorted((item for item in row if BLANK_RUN.match(item['text'])), key=lambda item: item['x0']):
        if runs and word['x0'] - runs[-1]['x1'] < 4:
            runs[-1]['x1'] = word['x1']
        else:
            runs.append(dict(word))
    return [run for run in runs if run['x1'] - run['x0'] >= MIN_BLANK_WIDTH]


def label_for(blank, row, rtl, blanks):
    """The printed words just before the blank in reading order, back to the previous blank: usually its label."""
    printed = [item for item in row if not BLANK_RUN.match(item['text'])]
    if rtl:
        limit = min([other['x0'] for other in blanks if other['x0'] >= blank['x1']], default=10 ** 6)
        before = sorted((item for item in printed if item['x0'] >= blank['x1'] - 1 and item['x1'] <= limit + 1), key=lambda item: item['x0'])
    else:
        limit = max([other['x1'] for other in blanks if other['x1'] <= blank['x0']], default=-1)
        before = sorted((item for item in printed if item['x1'] <= blank['x0'] + 1 and item['x0'] >= limit - 1), key=lambda item: -item['x1'])
    return read_words(before[:6], rtl)


def describe(page, index, as_ts):
    print(f'\n=== page {index} · {page.width:.1f} x {page.height:.1f} pt')
    words = page.extract_words(keep_blank_chars=False, use_text_flow=False, extra_attrs=['size'])
    rows = rows_of(words)

    print('\n--- text')
    for row in rows:
        text, _ = read_row(row)
        left, right = min(word['x0'] for word in row), max(word['x1'] for word in row)
        print(f"  y {row[0]['top']:6.1f}-{row[0]['bottom']:6.1f}  x {left:6.1f}-{right:6.1f}  {text}")

    blanks, boxes = [], []
    previous_text = ''
    for row in rows:
        row_text, rtl = read_row([word for word in row if not BLANK_RUN.match(word['text'])])
        row_blanks = merge_blanks(row)
        for blank in row_blanks:
            size = blank.get('size') or (blank['bottom'] - blank['top'])
            # A blank alone on its line belongs to the words of the line above it.
            label = label_for(blank, row, rtl, row_blanks) or (f'(line above) {previous_text}' if previous_text else '')
            blanks.append({'x0': blank['x0'], 'x1': blank['x1'], 'baseline': blank['bottom'] - 0.35 * size, 'label': label})
        ticks = [word for word in row if word['text'] in TICK_GLYPHS]
        for word in ticks:
            ink = ink_box(page, word) or (word['x0'], word['top'], word['x1'], word['bottom'])
            width = ink[2] - ink[0]
            # The words that belong to this box: from it to the next box on the line, in reading order.
            def after(item, box=word):
                others = [tick for tick in ticks if tick is not box]
                if rtl:
                    limit = max([tick['x1'] for tick in others if tick['x1'] < box['x0']], default=-1)
                    return limit < item['x0'] and item['x1'] <= box['x0'] + 1
                limit = min([tick['x0'] for tick in others if tick['x0'] > box['x1']], default=10 ** 6)
                return box['x1'] - 1 <= item['x0'] and item['x1'] < limit
            words_after = [item for item in row if item is not word and item['text'] not in TICK_GLYPHS and after(item)]
            # A bullet is small and a tick may spill over it; a square is ticked inside its frame.
            bullet = word['text'] == 'o' or width < 6.5
            size = max(10, round(width * 2)) if bullet else round(width * 1.1, 1)
            centre_x, centre_y = (ink[0] + ink[2]) / 2, (ink[1] + ink[3]) / 2
            # The engine's check mark is not symmetric about its point: its corner hangs below and its long arm
            # rises above. On a bullet the corner should rest at the bullet's foot; in a square the whole mark is centred.
            boxes.append({'x': centre_x if bullet else centre_x - 0.05 * size, 'y': centre_y - 0.17 * size if bullet else centre_y + 0.06 * size,
                          'ink': width, 'size': size, 'label': read_words(words_after, rtl)[:70]})
        if row_text.strip():
            previous_text = row_text[:60]

    # Drawn lines with no text on them are blanks too (a form made in a layout program has no underscores).
    def has_text_on(x0, x1, y):
        return any(word['x1'] > x0 and word['x0'] < x1 and word['top'] < y - 1 < word['bottom'] + 6 for word in words if not BLANK_RUN.match(word['text']))

    drawn = [(line['x0'], line['x1'], line['top']) for line in page.lines if abs(line['top'] - line['bottom']) < 1.5]
    drawn += [(rect['x0'], rect['x1'], rect['bottom']) for rect in page.rects if rect['height'] < 1.5 and rect['width'] > 25]
    for x0, x1, y in sorted(drawn, key=lambda item: (item[2], item[0])):
        if x1 - x0 > 25 and not has_text_on(x0, x1, y):
            blanks.append({'x0': x0, 'x1': x1, 'baseline': y - 2.5, 'label': '(drawn line)'})

    # Small drawn squares are tick boxes; larger ones are table cells or frames.
    for rect in page.rects:
        if 5 <= rect['width'] <= 16 and 5 <= rect['height'] <= 16:
            side = min(rect['width'], rect['height'])
            size = round(side * 1.1, 1)
            boxes.append({'x': (rect['x0'] + rect['x1']) / 2 - 0.05 * size, 'y': (rect['top'] + rect['bottom']) / 2 + 0.06 * size, 'ink': side, 'size': size, 'label': '(drawn square)'})

    print('\n--- blanks (text placements)')
    for blank in sorted(blanks, key=lambda item: (item['baseline'], -item['x1'])):
        line = f"  x0 {blank['x0']:6.1f}  x1 {blank['x1']:6.1f}  baseline {blank['baseline']:6.1f}  width {blank['x1'] - blank['x0']:5.1f}  after: {blank['label']}"
        if as_ts and re.search(r'חתימ|signature', blank['label'], re.IGNORECASE):
            # A signature is a picture: a rectangle standing on the line, about 34 points tall.
            line = (f"  {{ kind: 'image', field: '?', page: {index}, x: {blank['x0']:.1f}, y: {blank['baseline'] - 32:.1f}, width: {blank['x1'] - blank['x0']:.1f}, height: 34 }},"
                    f"  // {blank['label']}")
        elif as_ts:
            line = (f"  {{ kind: 'text', field: '?', page: {index}, x0: {blank['x0']:.1f}, x1: {blank['x1'] - 2.4:.1f}, baseline: {blank['baseline']:.1f} }},"
                    f"  // {blank['label']}")
        print(line)
    if not blanks:
        print('  (none found: the form may use table cells, or dotted leaders drawn as a picture; read the rendering)')

    print('\n--- boxes (mark placements)')
    for box in sorted(boxes, key=lambda item: (item['y'], -item['x'])):
        line = f"  x {box['x']:6.1f}  y {box['y']:6.1f}  ink {box['ink']:4.1f} wide  beside: {box['label']}"
        if as_ts:
            line = (f"  {{ kind: 'mark', field: '?', option: '?', page: {index}, shape: 'check', x: {box['x']:.1f}, y: {box['y']:.1f}, size: {box['size']:g} }},"
                    f"  // {box['label']}")
        print(line)
    if not boxes:
        print('  (none found)')

    tables = page.find_tables()
    if tables:
        print('\n--- table cells (a cell is a box to write or tick in)')
        for number, table in enumerate(tables):
            for row_number, row in enumerate(table.rows):
                cells = '  '.join(f'[{cell[0]:.0f},{cell[1]:.0f} → {cell[2]:.0f},{cell[3]:.0f}]' for cell in row.cells if cell)
                print(f'  table {number} row {row_number}: {cells}')


def main():
    args = [arg for arg in sys.argv[1:] if not arg.startswith('--')]
    if len(args) < 1:
        sys.exit(__doc__)
    only = None
    if '--page' in sys.argv:
        only = int(sys.argv[sys.argv.index('--page') + 1])
        args = [arg for arg in args if arg != str(only)]
    with pdfplumber.open(args[0]) as pdf:
        print(f'{args[0]}: {len(pdf.pages)} page(s)')
        for index, page in enumerate(pdf.pages):
            if only is None or only == index:
                describe(page, index, '--ts' in sys.argv)


if __name__ == '__main__':
    # On Windows, output that is captured or piped is written in the machine's code page, not UTF-8: Hebrew
    # comes out garbled, and on a machine with no Hebrew code page the script stops at the first letter.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    main()
