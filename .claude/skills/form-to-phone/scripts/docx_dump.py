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


def text_of(node) -> str:
    out = []
    for element in node.iter():
        if element.tag == W + 't':
            out.append(element.text or '')
        elif element.tag == W + 'tab':
            out.append('\t')
        elif element.tag in (W + 'br', W + 'cr'):
            out.append('\n')
        elif element.tag == W + 'noBreakHyphen':
            out.append('‑')
        elif element.tag == W + 'sym':
            # A symbol font character (a check box, an arrow): shown by its code.
            out.append('[symbol %s %s]' % (element.get(W + 'font') or '', element.get(W + 'char') or ''))
    return ''.join(out)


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


def walk(container, depth: int = 0) -> None:
    indent = '  ' * depth
    for child in container:
        if child.tag == W + 'p':
            text = text_of(child)
            if text.strip():
                print('%sP%s | %s' % (indent, describe(child), text))
        elif child.tag == W + 'tbl':
            print('%sTABLE' % indent)
            for number, row in enumerate(child.findall(W + 'tr'), 1):
                cells = []
                for cell in row.findall(W + 'tc'):
                    span = cell.find(f'{W}tcPr/{W}gridSpan')
                    parts = [text_of(p) for p in cell.findall(W + 'p') if text_of(p).strip()]
                    text = ' / '.join(parts)
                    cells.append(text + (' (spans %s)' % span.get(W + 'val') if span is not None else ''))
                    for nested in cell.findall(W + 'tbl'):
                        print('%s  (a table inside row %d)' % (indent, number))
                        walk([nested], depth + 2)
                print('%s  R%d | %s' % (indent, number, '  ||  '.join(cells)))
        elif child.tag == W + 'sdt':
            # A content control (a form field, a drop-down): its content is inside.
            content = child.find(W + 'sdtContent')
            if content is not None:
                walk(content, depth)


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
