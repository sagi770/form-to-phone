// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AttachmentsHandle } from '../engine/useAttachments'
import { example as form } from '../forms/example/definition'
import { exampleSample as sample } from '../forms/example/sample'
import ReviewScreen from './ReviewScreen'
import StepScreen from './StepScreen'
import WelcomeScreen from './WelcomeScreen'
import { nextScreen, prevScreen, progressPercent, screenOrder } from './screens'

const noAttachments: AttachmentsHandle = {
  attachments: [], ready: true, persistent: true, add: async () => [], remove: async () => undefined, clear: async () => undefined,
}
const step = (id: string) => form.steps.find(candidate => candidate.id === id)!

describe('screen order', () => {
  const order = screenOrder(form)

  it('runs from the welcome page through every step to the review and the finish', () => {
    expect(order).toEqual(['welcome', 'participant', 'preferences', 'approval', 'review', 'finish'])
    expect(nextScreen(order, 'approval')).toBe('review')
    expect(prevScreen(order, 'participant')).toBe('welcome')
    expect(nextScreen(order, 'finish')).toBe('finish')
    expect(progressPercent(order, 'welcome')).toBe(0)
    expect(progressPercent(order, 'finish')).toBe(100)
  })

  it('treats an unknown screen as the start', () => {
    expect(nextScreen(order, 'gone')).toBe('welcome')
    expect(progressPercent(order, 'gone')).toBe(0)
  })
})

describe('WelcomeScreen', () => {
  const actions = { onStart: vi.fn(), onContinue: vi.fn(), onStartNew: vi.fn() }

  it('says whose form it is, that it is not their site, and that the details stay on the device', () => {
    render(<WelcomeScreen form={form} hasSavedDraft={false} {...actions} />)
    expect(screen.getByRole('heading', { level: 1, name: form.title })).toBeInTheDocument()
    expect(screen.getByText(form.source.owner)).toBeInTheDocument()
    expect(screen.getByText(/אינה אתר רשמי/)).toBeInTheDocument()
    expect(screen.getByText(/לא נשלח לשום שרת/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחלה' })).toBeInTheDocument()
  })

  it('offers to continue a saved form instead of starting', () => {
    render(<WelcomeScreen form={form} hasSavedDraft {...actions} />)
    expect(screen.getByRole('button', { name: 'המשך מהמקום שבו עצרתי' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'התחלה' })).not.toBeInTheDocument()
  })
})

describe('StepScreen', () => {
  const props = { form, attachments: noAttachments, setValue: vi.fn(), goBack: vi.fn() }

  it('labels every blank with the form\'s own words, and marks the ones that may stay empty', () => {
    render(<StepScreen {...props} step={step('participant')} values={{}} goNext={vi.fn()} />)
    for (const label of ['שם מלא', 'טלפון נייד', 'תאריך הסדנה']) expect(screen.getByLabelText(label)).toBeInTheDocument()
    expect(screen.getByLabelText('אימייל (לא חובה)')).toBeInTheDocument()
  })

  it('lets a blank step go on, and stops on a wrong answer with its reason', async () => {
    const goNext = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<StepScreen {...props} step={step('participant')} values={{}} goNext={goNext} />)
    await user.click(screen.getByRole('button', { name: 'הבא' }))
    expect(goNext).toHaveBeenCalledTimes(1)

    rerender(<StepScreen {...props} step={step('participant')} values={{ mobile: '12345' }} goNext={goNext} />)
    await user.click(screen.getByRole('button', { name: 'הבא' }))
    expect(goNext).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toHaveTextContent('מספר נייד הוא 10 ספרות')
    expect(screen.getByLabelText('טלפון נייד')).toHaveFocus()
  })

  it('shows what the form says about an option once it is chosen, and the questions that follow from it', () => {
    render(<StepScreen {...props} step={step('preferences')} values={{ session: 'evening', topics: ['other'] }} goNext={vi.fn()} />)
    expect(screen.getByText('18:00 עד 21:00.')).toBeInTheDocument()
    expect(screen.queryByText('9:00 עד 12:00.')).not.toBeInTheDocument()
    expect(screen.getByText('בסדנת הערב מספר המקומות מוגבל.')).toBeInTheDocument()
    expect(screen.getByLabelText('איזה נושא?')).toBeInTheDocument()
  })

  it('passes what is typed and ticked to the draft', async () => {
    const setValue = vi.fn()
    const user = userEvent.setup()
    render(<StepScreen {...props} setValue={setValue} step={step('preferences')} values={{ topics: ['other'] }} goNext={vi.fn()} />)
    await user.click(screen.getByRole('radio', { name: 'בוקר' }))
    expect(setValue).toHaveBeenLastCalledWith('session', 'morning')
    await user.click(screen.getByRole('checkbox', { name: 'יסודות' }))
    expect(setValue).toHaveBeenLastCalledWith('topics', ['basics', 'other']) // the form's order, not the order of ticking
  })
})

describe('a box to tick and a heading that is the question', () => {
  const props = { form, attachments: noAttachments, goBack: vi.fn(), goNext: vi.fn() }

  it('ticks and unticks a sentence, with the sentence as its only label', async () => {
    const setValue = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<StepScreen {...props} setValue={setValue} step={step('approval')} values={{}} />)
    const box = screen.getByRole('checkbox', { name: 'קראתי את תנאי ההשתתפות ואני מסכים/ה להם.' })
    expect(screen.getAllByText('קראתי את תנאי ההשתתפות ואני מסכים/ה להם.')).toHaveLength(1)
    await user.click(box)
    expect(setValue).toHaveBeenLastCalledWith('terms', 'yes')
    rerender(<StepScreen {...props} setValue={setValue} step={step('approval')} values={{ terms: 'yes' }} />)
    await user.click(screen.getByRole('checkbox', { name: 'קראתי את תנאי ההשתתפות ואני מסכים/ה להם.' }))
    expect(setValue).toHaveBeenLastCalledWith('terms', '')
  })

  it('writes a label that repeats the step\'s heading once, as the heading', () => {
    const approval = step('approval')
    render(<StepScreen {...props} setValue={vi.fn()} step={{ ...approval, title: 'חתימה' }} values={{}} />)
    expect(screen.getByRole('heading', { level: 1, name: 'חתימה' })).toBeVisible()
    expect(document.getElementById('field-signature-label')).toHaveClass('visually-hidden')
    expect(document.getElementById('field-attendedBefore-label')).not.toHaveClass('visually-hidden')
  })

  it('keeps two questions with the same answers apart', async () => {
    const setValue = vi.fn()
    render(<StepScreen {...props} setValue={setValue} step={step('approval')} values={{}} />)
    expect(screen.getAllByRole('radio', { name: 'כן' })).toHaveLength(2)
    await userEvent.setup().click(screen.getAllByRole('radio', { name: 'כן' })[1])
    expect(setValue).toHaveBeenLastCalledWith('needsParking', 'yes')
  })
})

describe('ReviewScreen', () => {
  it('lets a complete form be produced, and reminds of documents that were not attached', () => {
    render(<ReviewScreen form={form} values={sample} attachments={[]} goTo={vi.fn()} onProduce={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'הפקת הטופס' })).toBeEnabled()
    expect(screen.getByText('מסמכים שלא צורפו כאן')).toBeInTheDocument()
    expect(screen.getByText('052-1234567')).toBeInTheDocument()
  })

  it('names what is missing, takes the respondent there, and holds the document back', async () => {
    const goTo = vi.fn()
    render(<ReviewScreen form={form} values={{ ...sample, fullName: '', mobile: '12' }} attachments={[]} goTo={goTo} onProduce={vi.fn()} />)
    expect(screen.getByText('נשארו 2 פרטים להשלים')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'הפקת הטופס' })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('button', { name: 'פרטי המשתתף' }))
    expect(goTo).toHaveBeenCalledWith('participant')
  })
})
