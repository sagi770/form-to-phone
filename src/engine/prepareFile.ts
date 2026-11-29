import type { Attachment } from './types'

// A phone photo is several megabytes and far sharper than a document needs. Before it is kept it is
// redrawn at a size that still reads well on paper, as a JPEG, so the output file stays easy to mail.

const MAX_SIDE = 1800
const JPEG_QUALITY = 0.82
export const MAX_PDF_BYTES = 12 * 1024 * 1024

export type Prepared = Pick<Attachment, 'name' | 'mime' | 'bytes' | 'width' | 'height'>

/** The reason a chosen file was not taken, in words for the respondent. */
export class FileRefused extends Error {}

type Drawable = ImageBitmap | HTMLImageElement

async function decode(file: File): Promise<{ image: Drawable; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
    } catch { /* fall through to the <img> decoder, which knows more formats on some phones */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const element = new Image()
    element.src = url
    await element.decode()
    return { image: element, width: element.naturalWidth, height: element.naturalHeight, release: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new FileRefused(`לא הצלחנו לקרוא את התמונה "${file.name}". אפשר לנסות לצלם שוב או לבחור קובץ אחר.`)
  }
}

async function shrinkImage(file: File): Promise<Prepared> {
  const { image, width, height, release } = await decode(file)
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new FileRefused('הדפדפן לא מאפשר לעבד תמונות. אפשר לצרף את המסמך למייל בנפרד.')
    context.fillStyle = '#ffffff' // a transparent background would turn black in a JPEG
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
    if (!blob) throw new FileRefused(`לא הצלחנו לעבד את התמונה "${file.name}".`)
    return { name: file.name, mime: 'image/jpeg', bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height }
  } finally {
    release()
  }
}

/** A chosen photo or PDF, ready to be kept and later added to the output. Throws FileRefused otherwise. */
export async function prepareFile(file: File): Promise<Prepared> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) throw new FileRefused(`הקובץ "${file.name}" גדול מדי (מעל 12 מ״ב). אפשר לצרף אותו למייל בנפרד.`)
    return { name: file.name, mime: 'application/pdf', bytes: new Uint8Array(await file.arrayBuffer()) }
  }
  if (file.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) return shrinkImage(file)
  throw new FileRefused(`אפשר לצרף תמונה או קובץ PDF. "${file.name}" הוא קובץ מסוג אחר.`)
}
