import bidiFactory from 'bidi-js'

const bidi = bidiFactory()
const HEBREW = /[֐-׿יִ-ﭏ]/

export const hasHebrew = (text: string) => HEBREW.test(text)

/**
 * A line of text in the order its characters are drawn from left to right.
 *
 * A PDF has no notion of right-to-left: glyphs are placed one after another, left to right. So
 * "רחוב הרצל 12" must be handed over as "12 לצרה בוחר". The Unicode bidirectional algorithm does this
 * properly: Hebrew runs are reversed, numbers and Latin words inside them keep their own order, and
 * brackets are mirrored. Text with no Hebrew at all (an email, a phone number) is left as it is.
 */
export function visualOrder(line: string): string {
  if (!hasHebrew(line)) return line
  const levels = bidi.getEmbeddingLevels(line, 'rtl')
  return bidi.getReorderedString(line, levels)
}
