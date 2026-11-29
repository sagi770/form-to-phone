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

export function visibleFields(step: Step, values: Values): Field[] {
  return step.fields.filter(field => holds(field.showWhen, values))
}

/** Every question that applies to these answers, in the form's order, with the step it is on. */
export function visibleAnswerFields(form: FormDefinition, values: Values): { step: Step; field: AnswerField }[] {
  return form.steps.flatMap(step =>
    visibleFields(step, values).filter(isAnswerField).map(field => ({ step, field })))
}

export function allAnswerFields(form: FormDefinition): AnswerField[] {
  return form.steps.flatMap(step => step.fields.filter(isAnswerField))
}

export function findField(form: FormDefinition, id: string): AnswerField | undefined {
  return allAnswerFields(form).find(field => field.id === id)
}
