import { readFileSync } from 'node:fs'
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, type PDFFont } from 'pdf-lib'
import { beforeAll, describe, expect, it } from 'vitest'
import { drawLeftToRight, fit, widthOf, wrap } from './text'
import { visualOrder } from './visual'

let font: PDFFont
let untouched: PDFFont

beforeAll(async () => {
  const bytes = new Uint8Array(readFileSync('public/fonts/Assistant-Regular.ttf'))
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  untouched = await doc.embedFont(bytes)
  font = drawLeftToRight(await doc.embedFont(bytes))
})

describe('visual order', () => {
  it('leaves text with no Hebrew as it is', () => {
    expect(visualOrder('israel@example.co.il')).toBe('israel@example.co.il')
    expect(visualOrder('050-1234567')).toBe('050-1234567')
  })

  it('reverses Hebrew and keeps numbers and Latin words inside it readable', () => {
    expect(visualOrder('שלום')).toBe('םולש')
    expect(visualOrder('הרצל 12')).toBe('12 לצרה')
    expect(visualOrder('סדנת AI למנהלים')).toBe('םילהנמל AI תנדס')
  })

  it('mirrors brackets, so they still open and close the right way', () => {
    expect(visualOrder('עוסק (פטור)')).toBe('(רוטפ) קסוע')
  })
})

describe('the font layer', () => {
  // If this fails after a library update, read the comment on drawLeftToRight before anything else.
  it('places glyphs in the order they are given, digits included', () => {
    const glyphs = (target: PDFFont, text: string) => target.encodeText(text).toString()
    expect(glyphs(font, 'אב')).not.toBe(glyphs(font, 'בא'))
    expect(glyphs(font, 'א12')).not.toBe(glyphs(untouched, 'א12')) // untouched, fontkit reverses a Hebrew-led run
    expect(glyphs(font, '12')).toBe(glyphs(untouched, '12'))
  })

  it('has a glyph for everything a form needs: Hebrew, digits, Latin, punctuation and the shekel sign', () => {
    const missing = [...'אבגדהוזחטיכלמנסעפצקרשתךםןףץ0123456789abcxyzABCXYZ@._-/:,()"\'₪–+*%!?'].filter(char =>
      (font as unknown as { embedder: { font: { hasGlyphForCodePoint: (code: number) => boolean } } }).embedder.font.hasGlyphForCodePoint(char.codePointAt(0)!) === false)
    expect(missing).toEqual([])
  })
})

describe('fitting text into a blank', () => {
  const long = 'רחוב הדוגמה הארוכה מאוד 123, דירה 45, קריית הדוגמאות 1234567'

  it('wraps at spaces and keeps every word', () => {
    const lines = wrap(font, long, 120, 10)
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.join(' ')).toBe(long)
    for (const line of lines) expect(widthOf(font, line, 10)).toBeLessThanOrEqual(120)
  })

  it('keeps a short answer at full size on one line', () => {
    expect(fit(font, 'ישראל ישראלי', 120, 11, 1)).toEqual({ size: 11, lines: ['ישראל ישראלי'], fits: true })
  })

  it('shrinks a longer answer before breaking it, and breaks it before it becomes unreadable', () => {
    const shrunk = fit(font, 'רחוב הדוגמה 12, דירה 3, תל אביב', 125, 11, 2)
    expect(shrunk.lines).toHaveLength(1)
    expect(shrunk.size).toBeLessThan(11)
    const broken = fit(font, long, 150, 11, 2)
    expect(broken.lines).toHaveLength(2)
    expect(broken.fits).toBe(true)
  })

  it('says so when the text cannot fit, and still keeps all of it', () => {
    const result = fit(font, long, 40, 11, 1)
    expect(result.fits).toBe(false)
    expect(result.lines.join(' ')).toBe(long)
  })
})
