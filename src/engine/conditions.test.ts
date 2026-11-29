import { describe, expect, it } from 'vitest'
import { example } from '../forms/example/definition'
import { holds, visibleAnswerFields, visibleFields } from './conditions'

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
    const notes = (session: string) => visibleFields(step, { session }).filter(field => field.kind === 'note').map(field => field.id)
    expect(notes('evening')).toEqual(['eveningNote'])
    expect(notes('morning')).toEqual([])
  })

  it('leaves a question that does not apply out of the answers', () => {
    const ids = (topics: string[]) => visibleAnswerFields(example, { topics }).map(({ field }) => field.id)
    expect(ids(['other'])).toContain('otherTopic')
    expect(ids(['basics'])).not.toContain('otherTopic')
  })
})
