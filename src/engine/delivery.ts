// Getting the finished file out of the browser. Nothing here talks to a server: the file goes to the
// phone's share sheet, to the downloads folder, or the respondent's own mail app is opened.

const LINK_LIFETIME_MS = 60_000

export function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true
  } catch {
    return false
  }
}

// The share sheet gets the file only: with a title or text beside it, some apps attach the text and
// drop the file. Must be called straight from a tap.
export async function shareFile(file: File): Promise<'shared' | 'cancelled' | 'failed'> {
  try {
    await navigator.share({ files: [file] })
    return 'shared'
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.hidden = true
  document.body.append(link) // Firefox only follows links that are in the page
  link.click()
  link.remove()
  // Not at once: some browsers read the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), LINK_LIFETIME_MS)
}

/** A mail with the recipient, subject and text filled in. A mailto link cannot carry the file itself. */
export function mailtoUrl(email: string, subject: string, body: string[]): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.join('\n'))}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
