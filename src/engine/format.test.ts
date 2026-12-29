import { describe, expect, it } from 'vitest'
import { chain, chainSample } from '../forms/example/chain'
import { example as form } from '../forms/example/definition'
import { exampleSample as sample } from '../forms/example/sample'
import { findField } from './conditions'
import { displayValue, formatDate, formatFileSize, formatMoney, formatPhone, interpolate, outputFileName, todayIso } from './format'
import type { Values } from './types'

describe('formatting', () => {
  it('takes today from the device calendar, not from UTC', () => {
    // 00:30 local time is still the previous day in UTC for anyone east of Greenwich.
    expect(todayIso(new Date(2026, 10, 29, 0, 30))).toBe('2026-11-29')
  })

  it('writes dates, amounts and phones the way they are written on paper', () => {
    expect(formatDate('2026-11-29')).toBe('29/11/2026')
    expect(formatMoney('2500')).toBe('2,500')
    expect(formatMoney('1234567.5')).toBe('1,234,567.50')
    expect(formatMoney('לא סכום')).toBe('לא סכום')
    expect(formatPhone('0501234567')).toBe('050-1234567')
    expect(formatPhone('+972501234567')).toBe('050-1234567')
    expect(formatPhone('031234567')).toBe('03-1234567')
  })

  it('shows a choice by its label, ticked boxes in the form\'s order, and an empty answer as nothing', () => {
    expect(displayValue(findField(form, 'session')!, sample)).toBe('ערב')
    expect(displayValue(findField(form, 'topics')!, { topics: ['other', 'basics'] })).toBe('יסודות, נושא אחר')
    expect(displayValue(findField(form, 'session')!, {})).toBe('')
    expect(displayValue(findField(form, 'mobile')!, sample)).toBe('052-1234567')
    expect(displayValue(findField(form, 'signature')!, sample)).toBe('נחתם')
    expect(displayValue(findField(form, 'terms')!, sample)).toBe('כן')
    expect(displayValue(findField(form, 'terms')!, {})).toBe('')
  })

  it('fills {field} placeholders and drops the ones with no answer', () => {
    expect(interpolate('הרשמה - {fullName} - {session}', form, sample)).toBe('הרשמה - דנה לדוגמה - ערב')
    expect(interpolate('{fullName}', form, {})).toBe('')
  })

  it('drops the old answer of a question that is hidden now, from the file name and from the mail', () => {
    const { subject, body } = chain.delivery
    const texts = (values: Values) => [outputFileName(chain, values), ...[subject, ...body].map(text => interpolate(text, chain, values))]
    expect(texts(chainSample)).toEqual([
      'פרטי עבודה - דנה לדוגמה - צרפת.pdf', 'פרטי עבודה: דנה לדוגמה צרפת', 'שלום,', 'מצורף הטופס של דנה לדוגמה.', 'צרפת',
    ])
    // The country hides because its own condition fails, and then because the question before it is hidden.
    for (const question of ['abroad', 'employed']) {
      expect(texts({ ...chainSample, [question]: 'no' })).toEqual([
        'פרטי עבודה - דנה לדוגמה.pdf', 'פרטי עבודה: דנה לדוגמה', 'שלום,', 'מצורף הטופס של דנה לדוגמה.', '',
      ])
    }
  })

  it('makes a file name every system accepts', () => {
    expect(outputFileName(form, sample)).toBe('הרשמה לסדנה - דנה לדוגמה.pdf')
    expect(outputFileName(form, { fullName: 'א/ב: "ג"' })).toBe('הרשמה לסדנה - א ב ג.pdf')
    expect(outputFileName(form, {})).toBe('הרשמה לסדנה.pdf')
  })

  it('sizes files in the units people know', () => {
    expect(formatFileSize(300)).toBe('1 ק״ב')
    expect(formatFileSize(215_000)).toBe('210 ק״ב')
    expect(formatFileSize(3_400_000)).toBe('3.2 מ״ב')
  })
})
