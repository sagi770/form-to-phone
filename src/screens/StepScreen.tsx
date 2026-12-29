import { useState } from 'react'
import FieldView, { Note, fieldDomId } from '../components/FieldView'
import { visibleFields } from '../engine/conditions'
import type { FormDefinition, Step, Values } from '../engine/types'
import type { AttachmentsHandle } from '../engine/useAttachments'
import { stepErrors } from '../engine/validate'

interface StepProps {
  form: FormDefinition
  step: Step
  values: Values
  attachments: AttachmentsHandle
  setValue: (id: string, value: string | string[]) => void
  goNext: () => void
  goBack: () => void
}

// One step of the form. "הבא" stops only on an answer that is wrong (a mistyped ID number); a blank is
// allowed for now and is listed on the review page, so nobody is stuck without a document at hand.
export default function StepScreen({ form, step, values, attachments, setValue, goNext, goBack }: StepProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [checkAll, setCheckAll] = useState(false)
  const errors = stepErrors(step, form, values)

  const next = () => {
    const firstWrong = Object.keys(errors)[0]
    if (firstWrong === undefined) return goNext()
    setCheckAll(true)
    document.getElementById(fieldDomId(firstWrong))?.focus()
  }

  return (
    <>
      <h1>{step.title}</h1>
      {step.intro?.map(text => <p key={text}>{text}</p>)}
      <div className="fields">
        {visibleFields(step, form, values).map(field => field.kind === 'note'
          ? <Note key={field.id} note={field} />
          : (
            <FieldView
              key={field.id}
              field={field}
              value={values[field.id]}
              error={(checkAll || checked[field.id]) ? errors[field.id] ?? null : null}
              onChange={value => setValue(field.id, value)}
              onBlur={() => setChecked(current => ({ ...current, [field.id]: true }))}
              attachments={attachments}
              // A heading that is itself the question ("הקבוצה המבוקשת") is written once, as the heading.
              labelHidden={field.label === step.title}
            />
          ))}
      </div>
      <footer className="screen-nav">
        <button type="button" onClick={goBack}>הקודם</button>
        <button type="button" className="primary" onClick={next}>הבא</button>
      </footer>
    </>
  )
}
