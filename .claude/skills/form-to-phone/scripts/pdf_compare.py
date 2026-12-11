#!/usr/bin/env python3
"""The original form and the app's output side by side in one picture, to LOOK at.

    python3 -I pdf_compare.py <original.pdf> <output.pdf> <picture.png> [--page 0] [--dpi 110]

The output is on the left and the original on the right. Check that every answer sits on its blank,
that nothing printed is covered, that Hebrew reads right to left with numbers the right way round,
and that marks are on the options they belong to. Zoom into a region with --crop x0,y0,x1,y1 (points
from the top-left corner, as pdf_layout.py prints them).

Needs pdfplumber (pip install pdfplumber).
"""
import sys

try:
    import pdfplumber
    from PIL import Image
except ImportError:
    sys.exit('pdfplumber is missing. Install it with: pip install pdfplumber')


def option(name, default):
    if name not in sys.argv:
        return default
    return sys.argv[sys.argv.index(name) + 1]


def render(path, page_number, dpi, crop):
    with pdfplumber.open(path) as pdf:
        page = pdf.pages[page_number]
        if crop:
            page = page.crop(crop)
        return page.to_image(resolution=dpi).original.convert('RGB')


def main():
    values = {option(name, None) for name in ('--page', '--dpi', '--crop')}
    args = [arg for arg in sys.argv[1:] if not arg.startswith('--') and arg not in values]
    if len(args) != 3:
        sys.exit(__doc__)
    original, output, picture = args
    page_number = int(option('--page', '0'))
    dpi = int(option('--dpi', '110'))
    crop_text = option('--crop', None)
    crop = tuple(float(part) for part in crop_text.split(',')) if crop_text else None

    left = render(output, page_number, dpi, crop)
    right = render(original, page_number, dpi, crop)
    gap = 16
    sheet = Image.new('RGB', (left.width + gap + right.width, max(left.height, right.height)), '#7a7a7a')
    sheet.paste(left, (0, 0))
    sheet.paste(right, (left.width + gap, 0))
    sheet.save(picture)
    print(f'{picture}: output on the left, original on the right ({sheet.width} x {sheet.height})')


if __name__ == '__main__':
    # On Windows, output that is captured or piped is written in the machine's code page, not UTF-8: a Hebrew
    # file name comes out garbled, and on a machine with no Hebrew code page the script stops when it prints it.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    main()
