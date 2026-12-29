#!/usr/bin/env python3
"""Everything a client's Word form holds, in reading order: every paragraph and every table cell
with its exact text, the headers and footers, the page setup, who made the file and when, and the
pictures inside it (extracted to a folder).

    python3 -I docx_dump.py <form.docx> [folder for the embedded pictures]

Standard library only. Use it for exact wording: a Hebrew form's text taken from its PDF comes out
wrapped, reordered and with hidden direction marks, so option labels must be copied from here.
Read the output together with a rendering of the document (render_doc.py): this gives the words,
the picture gives the layout. A line starts with P (paragraph), or R<n> inside a TABLE (one row,
cells separated by "||", paragraphs inside a cell by " / ").
Text inside a content control is printed like any other text, and a drop-down list or combo box is followed by
its options: "[options: a | b]". An option is shown by its display text, or by its value when it has none.
"""
import html
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

# Piping into `head` closes the pipe early; exit quietly instead of printing a traceback.
try:
    import signal
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)
except (ImportError, AttributeError, ValueError):
    pass

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
LIBRARIES = ('libreoffice', 'openoffice', 'python', 'docx4j', 'apache poi', 'phpword', 'google', 'pandoc', 'aspose')


def options_of(control) -> str:
    """The options of a drop-down list or combo box content control, as ' [options: a | b]', or ''."""
    props = control.find(W + 'sdtPr')
    if props is None:
        return ''
    items = []
    for kind in ('dropDownList', 'comboBox'):
        for listing in props.findall(W + kind):
            for item in listing.findall(W + 'listItem'):
                label = item.get(W + 'displayText')
                if label is None:
                    label = item.get(W + 'value') or ''
                items.append(label)
    return ' [options: %s]' % ' | '.join(items) if items else ''


def text_of(node) -> str:
    # In document order, so the options of a content control follow the text inside it.
    out = []

    def visit(element) -> None:
        if element.tag == W + 't':
            out.append(element.text or '')
        elif element.tag == W + 'tab':
            out.append('\t')
        elif element.tag in (W + 'br', W + 'cr'):
            out.append('\n')
        elif element.tag == W + 'noBreakHyphen':
            out.append('\u2011')
        elif element.tag == W + 'sym':
            # A symbol font character (a check box, an arrow): shown by its code.
            out.append('[symbol %s %s]' % (element.get(W + 'font') or '', element.get(W + 'char') or ''))
        elif element.tag == W + 'sdt':
            content = element.find(W + 'sdtContent')
            if content is not None:
                for child in content:
                    visit(child)
            out.append(options_of(element))
            return
        for child in element:
            visit(child)

    visit(node)
    return ''.join(out)


def unwrap(container, tag) -> list:
    """Children with this tag, looking inside content controls (also nested ones), in order."""
    found = []
    for child in container:
        if child.tag == tag:
            found.append(child)
        elif child.tag == W + 'sdt':
            content = child.find(W + 'sdtContent')
            if content is not None:
                found.extend(unwrap(content, tag))
    return found


def paragraphs_of(cell) -> list:
    """(text, options of controls around it) for each paragraph of a cell, looking inside content controls."""
    found = []
    for child in cell:
        if child.tag == W + 'p':
            found.append((text_of(child), ''))
        elif child.tag == W + 'sdt':
            content = child.find(W + 'sdtContent')
            if content is not None:
                around = options_of(child)
                for text, inner in paragraphs_of(content):
                    found.append((text, inner + around))
    return found


def cells_of(row) -> list:
    """(cell, options of controls around it) for each cell of a row, looking inside content controls."""
    found = []
    for child in row:
        if child.tag == W + 'tc':
            found.append((child, ''))
        elif child.tag == W + 'sdt':
            content = child.find(W + 'sdtContent')
            if content is not None:
                around = options_of(child)
                for cell, inner in cells_of(content):
                    found.append((cell, inner + around))
    return found


def describe(paragraph) -> str:
    notes = []
    style = paragraph.find(f'{W}pPr/{W}pStyle')
    if style is not None:
        notes.append(style.get(W + 'val'))
    if paragraph.find(f'{W}pPr/{W}numPr') is not None:
        notes.append('list item')
    runs = paragraph.findall(f'.//{W}r')
    if runs and all(run.find(f'{W}rPr/{W}b') is not None for run in runs if text_of(run).strip()):
        notes.append('bold')
    return ' [%s]' % ', '.join(note for note in notes if note) if notes else ''


def walk(container, depth: int = 0, around: str = '') -> None:
    indent = '  ' * depth
    for child in container:
        if child.tag == W + 'p':
            text = text_of(child)
            if text.strip():
                print('%sP%s | %s' % (indent, describe(child), text + around))
        elif child.tag == W + 'tbl':
            print('%sTABLE' % indent)
            for number, row in enumerate(unwrap(child, W + 'tr'), 1):
                cells = []
                nested_tables = []
                for cell, cell_options in cells_of(row):
                    span = cell.find(f'{W}tcPr/{W}gridSpan')
                    parts = [text + opts for text, opts in paragraphs_of(cell) if text.strip()]
                    text = ' / '.join(parts) + cell_options
                    cells.append(text + (' (spans %s)' % span.get(W + 'val') if span is not None else ''))
                    nested_tables.extend(unwrap(cell, W + 'tbl'))
                for nested in nested_tables:
                        print('%s  (a table inside row %d)' % (indent, number))
                        walk([nested], depth + 2)
                print('%s  R%d | %s' % (indent, number, '  ||  '.join(cells)))
        elif child.tag == W + 'sdt':
            # A content control (a form field, a drop-down): its content is inside.
            content = child.find(W + 'sdtContent')
            if content is not None:
                # A control around a paragraph: its options follow that paragraph's text.
                walk(content, depth, around + options_of(child))


def properties(package, names) -> None:
    values = {}
    for name in ('docProps/core.xml', 'docProps/app.xml'):
        if name not in names:
            continue
        xml = package.read(name).decode('utf8', errors='replace')
        for key in ('title', 'creator', 'lastModifiedBy', 'created', 'modified', 'lastPrinted', 'Application', 'AppVersion', 'Pages'):
            found = re.search(r'<(?:\w+:)?%s\b[^>]*>(.*?)</(?:\w+:)?%s>' % (key, key), xml, re.S)
            if found and found.group(1).strip():
                values[key] = html.unescape(found.group(1).strip())
    if not values:
        print('PROPERTIES none: the file does not say who made it or when.')
        return
    print('PROPERTIES', ', '.join('%s=%s' % item for item in values.items()))
    written_by = ' '.join(values.get(key, '') for key in ('creator', 'Application')).lower()
    if any(library in written_by for library in LIBRARIES):
        print('PROPERTIES note: the file was written or re-saved by a program, so its dates say nothing about the age of the form.')
    elif 'created' not in values:
        print('PROPERTIES note: no creation date in the file: the age of the form is unknown, do not infer it.')


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help'):
        sys.exit(__doc__)
    path = sys.argv[1]
    if not zipfile.is_zipfile(path):
        sys.exit('%s is not a .docx file. An old .doc can be converted first: soffice --headless --convert-to docx <file>' % path)
    with zipfile.ZipFile(path) as package:
        names = package.namelist()
        if 'word/document.xml' not in names:
            sys.exit('%s has no word/document.xml: is it a Word document?' % path)
        properties(package, names)
        root = ET.fromstring(package.read('word/document.xml'))
        body = root.find(W + 'body')
        section = body.find(W + 'sectPr') if body is not None else None
        if section is not None:
            size, margins = section.find(W + 'pgSz'), section.find(W + 'pgMar')
            twips = lambda element, key: round(int(element.get(W + key, 0)) / 567, 1) if element is not None else None  # centimetres
            print('PAGE %s x %s cm, margins top %s right %s bottom %s left %s cm, right-to-left: %s' % (
                twips(size, 'w'), twips(size, 'h'), twips(margins, 'top'), twips(margins, 'right'), twips(margins, 'bottom'), twips(margins, 'left'),
                section.find(W + 'bidi') is not None,
            ))
        for name in sorted(names):
            kind = re.match(r'word/(header|footer)\d*\.xml$', name)
            if kind:
                text = text_of(ET.fromstring(package.read(name))).strip()
                if text:
                    print('%s %s | %s' % (kind.group(1).upper(), name, text))
        if body is not None:
            walk(body)
        media = [name for name in names if name.startswith('word/media/')]
        print('PICTURES', media)
        if media and len(sys.argv) > 2:
            target = Path(sys.argv[2])
            target.mkdir(parents=True, exist_ok=True)
            for name in media:
                (target / Path(name).name).write_bytes(package.read(name))
            print('pictures saved to', target)


if __name__ == '__main__':
    # On Windows, output that is captured or piped is written in the machine's code page, not UTF-8: Hebrew
    # comes out garbled, and on a machine with no Hebrew code page the script stops at the first letter.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    main()
