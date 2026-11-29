import type { FormDefinition } from './engine/types'
import { formById, listedForms } from './forms/registry'

/**
 * The form an address opens: /<id>, ignoring case and trailing slashes. When the project lists a single
 * form, every other address opens it too, so its link can be the bare domain. null means the list.
 */
export function formForPath(pathname: string): FormDefinition | null {
  const match = /^\/([^/]+)\/*$/.exec(pathname.toLowerCase())
  const named = match === null ? null : formById(match[1])
  if (named !== null) return named
  const listed = listedForms()
  return listed.length === 1 ? listed[0] : null
}
