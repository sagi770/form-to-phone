import { describe, expect, it } from 'vitest'
import { chain, chainSample } from '../forms/example/chain'
import { example } from '../forms/example/definition'
import { holds, visibleAnswerFields, visibleFields } from './conditions'
import type { FormDefinition, Values } from './types'

describe('conditions', () => {
  it('holds with no condition, on a chosen option, on one of several, and on a ticked box', () => {
    expect(holds(undefined, {})).toBe(true)
    expect(holds({ field: 'status', is: 'none' }, { status: 'none' })).toBe(true)
    expect(holds({ field: 'status', is: ['authorized', 'exempt'] }, { status: 'exempt' })).toBe(true)
    expect(holds({ field: 'status', is: 'none' }, {})).toBe(false)
    expect(holds({ field: 'topics', is: 'other' }, { topics: ['basics', 'other'] })).toBe(true)
    expect(holds({ field: 'name', filled: true }, { name: '  ' })).toBe(false)
    expect(holds({ field: 'name', filled: true }, { name: 'דנה' })).toBe(true)
  })

  it('needs every condition of a list', () => {
    const both = [{ field: 'status', is: 'none' }, { field: 'company', is: 'b' }]
    expect(holds(both, { status: 'none', company: 'b' })).toBe(true)
    expect(holds(both, { status: 'none', company: 'a' })).toBe(false)
  })

  it('is satisfied by any one condition of an `any` group', () => {
    const either = { any: [{ field: 'illness', is: 'yes' }, { field: 'medicine', is: 'yes' }] }
    expect(holds(either, { illness: 'no', medicine: 'yes' })).toBe(true)
    expect(holds(either, { illness: 'no', medicine: 'no' })).toBe(false)
    expect(holds(either, {})).toBe(false)
  })

  it('shows a note only while its condition holds', () => {
    const step = example.steps.find(candidate => candidate.id === 'preferences')!
    const notes = (session: string) => visibleFields(step, example, { session }).filter(field => field.kind === 'note').map(field => field.id)
    expect(notes('evening')).toEqual(['eveningNote'])
    expect(notes('morning')).toEqual([])
  })

  it('leaves a question that does not apply out of the answers', () => {
    const ids = (topics: string[]) => visibleAnswerFields(example, { topics }).map(({ field }) => field.id)
    expect(ids(['other'])).toContain('otherTopic')
    expect(ids(['basics'])).not.toContain('otherTopic')
  })
})

describe('questions that depend on one another', () => {
  // The same questions from the last to the first, so that each one depends on a later one.
  const backwards: FormDefinition = {
    ...chain, steps: chain.steps.toReversed().map(step => ({ ...step, fields: step.fields.toReversed() })),
  }
  const ids = (form: FormDefinition, values: Values) => visibleAnswerFields(form, values).map(({ field }) => field.id)

  it('hides every question after the one that was hidden, whatever was answered there before', () => {
    expect(ids(chain, chainSample)).toEqual(['fullName', 'employed', 'abroad', 'country', 'permit'])
    expect(ids(chain, { ...chainSample, abroad: 'no' })).toEqual(['fullName', 'employed', 'abroad'])
    expect(ids(chain, { ...chainSample, employed: 'no' })).toEqual(['fullName', 'employed'])
  })

  it('does the same when each question depends on a later one', () => {
    expect(ids(backwards, chainSample)).toEqual(['permit', 'country', 'abroad', 'employed', 'fullName'])
    expect(ids(backwards, { ...chainSample, abroad: 'no' })).toEqual(['abroad', 'employed', 'fullName'])
    expect(ids(backwards, { ...chainSample, employed: 'no' })).toEqual(['employed', 'fullName'])
  })

  it('does not get stuck on two questions that wait for each other', () => {
    const loop: FormDefinition = {
      ...chain,
      steps: [{
        id: 'loop',
        title: 'מעגל',
        fields: [
          { kind: 'text', id: 'first', label: 'ראשונה', showWhen: { field: 'second', filled: true } },
          { kind: 'text', id: 'second', label: 'שנייה', showWhen: { field: 'first', filled: true } },
        ],
      }],
    }
    const answers: Values[] = [{}, { first: 'א' }, { second: 'ב' }, { first: 'א', second: 'ב' }]
    for (const values of answers) expect(() => ids(loop, values)).not.toThrow()
  })
})
