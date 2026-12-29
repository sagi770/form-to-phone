import type { AnswerField, Condition, Conditions, Field, FormDefinition, Step, Values } from './types'

export function isFilled(value: string | string[] | undefined): boolean {
  if (Array.isArray(value)) return value.length > 0
  return typeof value === 'string' && value.trim().length > 0
}

function holdsOne(condition: Condition, values: Values): boolean {
  const value = values[condition.field]
  if ('filled' in condition) return isFilled(value)
  const wanted = Array.isArray(condition.is) ? condition.is : [condition.is]
  const held = Array.isArray(value) ? value : value === undefined ? [] : [value]
  return held.some(id => wanted.includes(id))
}

/** Every single condition inside, whichever way they are combined. */
export function conditionList(conditions: Conditions | undefined): Condition[] {
  if (conditions === undefined) return []
  if (Array.isArray(conditions)) return conditions
  return 'any' in conditions ? conditions.any : [conditions]
}

/** True when there is no condition, when every condition of a list holds, or when one of `any` holds. */
export function holds(conditions: Conditions | undefined, values: Values): boolean {
  if (conditions === undefined) return true
  if (!Array.isArray(conditions) && 'any' in conditions) return conditions.any.some(condition => holdsOne(condition, values))
  return conditionList(conditions).every(condition => holdsOne(condition, values))
}

export function isAnswerField(field: Field): field is AnswerField {
  return field.kind !== 'note'
}

/**
 * The answers that count: an answer counts only while its question is shown. The draft keeps the old answer of a
 * hidden question, and that one is left out here. Without it another question may hide, so this looks again until
 * nothing more is left out. Every round has fewer answers, so it ends even when two questions wait for each other.
 */
export function countedAnswers(form: FormDefinition, values: Values): Values {
  const hidden = new Set(allAnswerFields(form).filter(field => !holds(field.showWhen, values)).map(field => field.id))
  const kept = Object.entries(values).filter(([id]) => !hidden.has(id))
  return kept.length === Object.keys(values).length ? values : countedAnswers(form, Object.fromEntries(kept))
}

/** What is shown on a step. It takes the whole form, because a condition can lean on a question of another step. */
export function visibleFields(step: Step, form: FormDefinition, values: Values): Field[] {
  const counted = countedAnswers(form, values)
  return step.fields.filter(field => holds(field.showWhen, counted))
}

/** Every question that applies to these answers, in the form's order, with the step it is on. */
export function visibleAnswerFields(form: FormDefinition, values: Values): { step: Step; field: AnswerField }[] {
  return form.steps.flatMap(step =>
    visibleFields(step, form, values).filter(isAnswerField).map(field => ({ step, field })))
}

export function allAnswerFields(form: FormDefinition): AnswerField[] {
  return form.steps.flatMap(step => step.fields.filter(isAnswerField))
}

export function findField(form: FormDefinition, id: string): AnswerField | undefined {
  return allAnswerFields(form).find(field => field.id === id)
}
