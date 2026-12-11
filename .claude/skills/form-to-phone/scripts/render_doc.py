#!/usr/bin/env python3
"""A form the way it prints: a PDF, and one PNG per page to LOOK at.

    python3 -I render_doc.py <document> <outdir> [--dpi 110]

<document> may be a PDF, a photo or scan of a page (png, jpg), or anything LibreOffice opens (doc,
docx, odt, rtf, xlsx). A PDF is only rendered; anything else is first turned into
<outdir>/<name>.pdf, and that PDF is what the app later writes the answers on, so keep it. A photo
becomes one A4-wide page.

A paper form is a layout. The pictures show what the text dump cannot: which blank belongs to which
label, what is a table, what is a tick box, where the signature goes. Use the same script at the end
on the app's sample output (samples/<form>.pdf) to see the answers in their places.

Needs pdfplumber (pip install pdfplumber). Converting an office document also needs LibreOffice.
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    sys.exit('pdfplumber is missing. Install it with: pip install pdfplumber')

SOFFICE_PLACES = [
    'soffice', 'libreoffice',
    '/Applications/LibreOffice.app/Contents/MacOS/soffice',
    r'C:\Program Files\LibreOffice\program\soffice.exe',
    r'C:\Program Files (x86)\LibreOffice\program\soffice.exe',
]


def find_soffice():
    for place in SOFFICE_PLACES:
        found = shutil.which(place) or (place if Path(place).is_file() else None)
        if found:
            return found
    return None


def to_pdf(document: Path, outdir: Path) -> Path:
    soffice = find_soffice()
    if not soffice:
        sys.exit('This is not a PDF, and LibreOffice was not found to convert it.\n'
                 'Install LibreOffice, or open the document in Word and save it as PDF, then run this on the PDF.')
    # A profile of its own, so that a LibreOffice window the person has open does not swallow the job.
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run([soffice, f'-env:UserInstallation={Path(profile).as_uri()}', '--headless',
                        '--convert-to', 'pdf', '--outdir', str(outdir), str(document)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pdf = outdir / f'{document.stem}.pdf'
    if not pdf.is_file():
        sys.exit(f'LibreOffice did not produce {pdf}.')
    return pdf


def picture_to_pdf(document: Path, outdir: Path) -> Path:
    from PIL import Image
    pdf = outdir / f'{document.stem}.pdf'
    picture = Image.open(document).convert('RGB')
    # The resolution is chosen so that the page comes out as wide as A4 (8.27 inches, 595 points).
    picture.save(pdf, 'PDF', resolution=picture.width / 8.27)
    return pdf


def main():
    args = [arg for arg in sys.argv[1:] if not arg.startswith('--')]
    dpi = 110
    if '--dpi' in sys.argv:
        dpi = int(sys.argv[sys.argv.index('--dpi') + 1])
        args = [arg for arg in args if arg != str(dpi)]
    if len(args) != 2:
        sys.exit(__doc__)
    document, outdir = Path(args[0]), Path(args[1])
    if not document.is_file():
        sys.exit(f'{document} was not found.')
    outdir.mkdir(parents=True, exist_ok=True)
    kind = document.suffix.lower()
    pdf = document if kind == '.pdf' else picture_to_pdf(document, outdir) if kind in {'.png', '.jpg', '.jpeg'} else to_pdf(document, outdir)
    with pdfplumber.open(pdf) as opened:
        for number, page in enumerate(opened.pages, start=1):
            picture = outdir / f'{document.stem}-{number}.png'
            page.to_image(resolution=dpi).save(str(picture))
            print(picture)
    if pdf != document:
        print(pdf)


if __name__ == '__main__':
    # On Windows, output that is captured or piped is written in the machine's code page, not UTF-8: a Hebrew
    # file name comes out garbled, and on a machine with no Hebrew code page the script stops when it prints it.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    main()
