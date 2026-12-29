import { describe, expect, it } from 'vitest'
import { chain, chainSample } from '../forms/example/chain'
import { example as form } from '../forms/example/definition'
import { exampleSample as sample } from '../forms/example/sample'
import type { Attachment, TextField, Values } from './types'
import {
  fieldError, isValidEmail, isValidIsoDate, isValidIsraeliId, isValidMobile, isValidPhone, missingDocuments, parseMoney, problems, stepErrors,
} from './validate'

const text = (format: TextField['format'], extra: Partial<TextField> = {}): TextField => ({ kind: 'text', id: 'x', label: 'x', format, ...extra })
const attachment = (fieldId: string): Attachment => ({
  id: fieldId, formId: form.id, fieldId, name: 'a.jpg', mime: 'image/jpeg', bytes: new Uint8Array([1]), addedAt: '2026-01-01T00:00:00.000Z',
})

describe('Israeli ID number', () => {
  it('accepts a number whose check digit is right, with or without leading zeros', () => {
    expect(isValidIsraeliId('123456782')).toBe(true)
    expect(isValidIsraeliId('000000018')).toBe(true)
    expect(isValidIsraeliId('00018')).toBe(true)
    expect(isValidIsraeliId('18')).toBe(false) // too short to have been typed on purpose
  })

  it('refuses a wrong check digit, letters, too many digits and all zeros', () => {
    expect(isValidIsraeliId('123456789')).toBe(false)
    expect(isValidIsraeliId('12345678a')).toBe(false)
    expect(isValidIsraeliId('000000000')).toBe(false)
    expect(isValidIsraeliId('1234567820')).toBe(false)
  })
})

describe('phones, email, money, dates', () => {
  it('reads a mobile number however it is typed', () => {
    expect(isValidMobile('050-123 4567')).toBe(true)
    expect(isValidMobile('+972 50 1234567')).toBe(true)
    expect(isValidMobile('03-1234567')).toBe(false)
    expect(isValidMobile('05012345')).toBe(false)
    expect(isValidPhone('03-1234567')).toBe(true)
  })

  it('checks an email address loosely, the way people really write them', () => {
    expect(isValidEmail('israel@example.co.il')).toBe(true)
    expect(isValidEmail('israel@example')).toBe(false)
    expect(isValidEmail('israel example@x.com')).toBe(false)
  })

  it('reads an amount with commas or a shekel sign, and refuses zero and words', () => {
    expect(parseMoney('2,500')).toBe(2500)
    expect(parseMoney('1500.5 ₪')).toBe(1500.5)
    expect(parseMoney('0')).toBeNull()
    expect(parseMoney('1.234')).toBeNull()
    expect(parseMoney('אלף')).toBeNull()
  })

  it('reads one comma with one or two digits after it as a decimal point', () => {
    expect(parseMoney('1500,50')).toBe(1500.5)
    expect(parseMoney('1500,5')).toBe(1500.5)
    expect(parseMoney('12,34')).toBe(12.34)
    expect(parseMoney('0,50')).toBe(0.5)
  })

  it('reads commas between groups of three digits as thousands commas', () => {
    expect(parseMoney('2,500')).toBe(2500)
    expect(parseMoney('12,500')).toBe(12500)
    expect(parseMoney('2,500.50')).toBe(2500.5)
    expect(parseMoney('1,234,567')).toBe(1234567)
    expect(parseMoney('1 500')).toBe(1500)
  })

  it('refuses an amount with a comma in any other place', () => {
    for (const amount of ['25,00,0', '1,500,5', '1,2345', '1500,500', '0,500', '1500,', ',5']) {
      expect(fieldError(text('money'), amount), amount).toBe('כותבים סכום במספרים, למשל 1500 או 1500.50.')
    }
  })

  it('refuses a date that does not exist', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true)
    expect(isValidIsoDate('2026-02-30')).toBe(false)
    expect(isValidIsoDate('28/02/2026')).toBe(false)
  })
})

describe('fieldError', () => {
  it('never complains about an empty answer', () => {
    expect(fieldError(text('idNumber'), '')).toBeNull()
    expect(fieldError(text('idNumber'), undefined)).toBeNull()
  })

  it('explains what is wrong in words', () => {
    expect(fieldError(text('idNumber'), '123456789')).toContain('תעודת הזהות')
    expect(fieldError(text('mobile'), '123')).toContain('05')
    expect(fieldError(text('digits'), '12a')).toContain('ספרות')
    expect(fieldError(text('digits', { minLength: 4 }), '12')).toContain('לפחות 4')
    expect(fieldError(text('plain', { maxLength: 3 }), 'ארוך מדי')).toContain('עד 3')
    expect(fieldError({ kind: 'choice', id: 'c', label: 'c', options: [{ id: 'a', label: 'a' }] }, 'b')).not.toBeNull()
    expect(fieldError({ kind: 'date', id: 'd', label: 'd' }, '2026-13-01')).toBe('התאריך לא תקין.')
  })
})

describe('problems and reminders', () => {
  it('finds nothing wrong with the sample', () => {
    expect(problems(form, sample, [])).toEqual([])
  })

  it('lists empty required answers and wrong ones, each with its step', () => {
    const found = problems(form, { ...sample, fullName: '', mobile: '12' }, [])
    expect(found.map(problem => [problem.step.id, problem.field.id])).toEqual([['participant', 'fullName'], ['participant', 'mobile']])
    expect(found[0].message).toBe('חסר')
  })

  it('asks for a conditional answer only while its condition holds', () => {
    const ids = (topics: string[]) => problems(form, { ...sample, topics, otherTopic: '' }, []).map(problem => problem.field.id)
    expect(ids(['other'])).toEqual(['otherTopic'])
    expect(ids(['basics'])).toEqual([])
  })

  it('asks for nothing that follows from the old answer of a hidden question', () => {
    const ids = (values: Values) => problems(chain, { ...chainSample, ...values }, []).map(problem => problem.field.id)
    expect(ids({ country: '' })).toEqual(['country'])
    expect(ids({ country: '', employed: 'no' })).toEqual([])

    const tooLong = { ...chainSample, country: 'מדינה ששמה ארוך מכל מה שיש לו מקום' }
    expect(stepErrors(chain.steps[1], chain, tooLong)).toEqual({ country: expect.any(String) })
    expect(stepErrors(chain.steps[1], chain, { ...tooLong, employed: 'no' })).toEqual({})

    expect(missingDocuments(chain, chainSample, []).map(({ field }) => field.id)).toEqual(['permit'])
    expect(missingDocuments(chain, { ...chainSample, employed: 'no' }, [])).toEqual([])
  })

  it('counts a required box as missing until it is ticked', () => {
    expect(problems(form, { ...sample, terms: '' }, []).map(problem => problem.field.id)).toEqual(['terms'])
  })

  it('reminds of an optional document until it is attached, without blocking', () => {
    expect(missingDocuments(form, sample, []).map(({ field }) => field.id)).toEqual(['studentCard'])
    expect(missingDocuments(form, sample, [attachment('studentCard')])).toEqual([])
  })

  it('reports errors of one step only, and only for filled answers', () => {
    const step = form.steps.find(candidate => candidate.id === 'participant')!
    expect(stepErrors(step, form, { ...sample, mobile: '5', email: '', workshopDate: '' })).toEqual({ mobile: expect.any(String) })
  })
})
