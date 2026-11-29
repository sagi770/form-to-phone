import type { PDFFont } from 'pdf-lib'

export const MIN_TEXT_SIZE = 6.5

/**
 * Makes pdf-lib place this font's glyphs strictly left to right.
 *
 * fontkit guesses a script from the first letter and, for Hebrew, reverses the whole run, digits
 * included, so "הרצל 12" would come out with 21. We reorder the text ourselves (visual.ts) and need
 * the font layer to leave the order alone. text.test.ts fails if a library update changes this.
 */
export function drawLeftToRight(font: PDFFont): PDFFont {
  type Layout = (text: unknown, features?: unknown, script?: unknown, language?: unknown, direction?: unknown) => unknown
  const fontkitFont = (font as unknown as { embedder: { font: { layout: Layout } } }).embedder.font
  const layout = fontkitFont.layout.bind(fontkitFont)
  fontkitFont.layout = (text, features) => layout(text, features, undefined, undefined, 'ltr')
  return font
}

export const widthOf = (font: PDFFont, text: string, size: number) => font.widthOfTextAtSize(text, size)

/** Breaks text into lines no wider than `width`. A single word that is too wide gets a line of its own. */
export function wrap(font: PDFFont, text: string, width: number, size: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(word => word.length > 0)
    let line = ''
    for (const word of words) {
      const candidate = line === '' ? word : `${line} ${word}`
      if (line === '' || widthOf(font, candidate, size) <= width) line = candidate
      else {
        lines.push(line)
        line = word
      }
    }
    if (line !== '' || words.length === 0) lines.push(line)
  }
  return lines
}

export interface Fitted { size: number; lines: string[]; fits: boolean }

/** Below this a single shrunken line is harder to read than two lines at full size. */
const COMFORTABLE_SIZE = 8.5

/**
 * How the text is written into a blank of `width`: on one line while that stays comfortably
 * readable, otherwise on up to `maxLines` lines at the largest size that works. When even the
 * minimum is too big the text is kept whole and `fits` is false.
 */
export function fit(font: PDFFont, text: string, width: number, size: number, maxLines: number): Fitted {
  const fitsAt = (candidate: number, limit: number): string[] | null => {
    const lines = wrap(font, text, width, candidate)
    return lines.length <= limit && lines.every(line => widthOf(font, line, candidate) <= width) ? lines : null
  }
  const floor = maxLines > 1 ? COMFORTABLE_SIZE : MIN_TEXT_SIZE
  for (let candidate = size; candidate >= floor; candidate -= 0.5) {
    const lines = fitsAt(candidate, 1)
    if (lines) return { size: candidate, lines, fits: true }
  }
  for (let candidate = size; candidate >= MIN_TEXT_SIZE; candidate -= 0.5) {
    const lines = fitsAt(candidate, maxLines)
    if (lines) return { size: candidate, lines, fits: true }
  }
  return { size: MIN_TEXT_SIZE, lines: wrap(font, text, width, MIN_TEXT_SIZE), fits: false }
}
