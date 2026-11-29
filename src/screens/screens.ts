import type { FormDefinition } from '../engine/types'

// A form's screens, in order: the welcome page, one screen per step, the review and the finish.
export const WELCOME = 'welcome'
export const REVIEW = 'review'
export const FINISH = 'finish'

export function screenOrder(form: FormDefinition): string[] {
  return [WELCOME, ...form.steps.map(step => step.id), REVIEW, FINISH]
}

// A screen that is not in the order behaves like "before the first": next and prev land on the first step.
export function nextScreen(order: string[], current: string): string {
  return order[Math.min(order.indexOf(current) + 1, order.length - 1)]
}

export function prevScreen(order: string[], current: string): string {
  return order[Math.max(order.indexOf(current) - 1, 0)]
}

export function progressPercent(order: string[], current: string): number {
  const index = order.indexOf(current)
  return index < 0 ? 0 : Math.round((index / (order.length - 1)) * 100)
}
