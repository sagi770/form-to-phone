import { isAnswerField, visibleFields } from '../engine/conditions'
import { displayValue } from '../engine/format'
import type { Attachment, FormDefinition, Values } from '../engine/types'
import { missingDocuments, problems } from '../engine/validate'

interface ReviewProps {
  form: FormDefinition
  values: Values
  attachments: Attachment[]
  goTo: (screen: string) => void
  onProduce: () => void
}

// Everything that was filled in, step by step, with what is still missing on top. The document is
// produced only when nothing required is missing and nothing is wrong.
export default function ReviewScreen({ form, values, attachments, goTo, onProduce }: ReviewProps) {
  const open = problems(form, values, attachments)
  const documents = missingDocuments(form, values, attachments)
  const stepsToFix = form.steps.filter(step => open.some(problem => problem.step.id === step.id))

  return (
    <>
      <h1>בדיקה לפני הפקת הטופס</h1>

      {open.length > 0 && (
        <div className="note note--warning" role="status">
          <p className="note-title">{open.length === 1 ? 'נשאר פרט אחד להשלים' : `נשארו ${open.length} פרטים להשלים`}</p>
          <ul className="problem-list">
            {stepsToFix.map(step => (
              <li key={step.id}>
                <button type="button" className="link" onClick={() => goTo(step.id)}>{step.title}</button>
                {': '}
                {open.filter(problem => problem.step.id === step.id).map(problem => problem.field.label).join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      {form.steps.map(step => {
        const fields = visibleFields(step, form, values).filter(isAnswerField)
        if (fields.length === 0) return null
        return (
          <section key={step.id} className="review-section">
            <div className="review-head">
              <h2>{step.title}</h2>
              <button type="button" className="quiet" onClick={() => goTo(step.id)} aria-label={`עריכת ${step.title}`}>עריכה</button>
            </div>
            <dl className="review-list">
              {fields.map(field => {
                const text = displayValue(field, values, attachments)
                const wrong = open.find(problem => problem.field.id === field.id)
                const optionalDocument = field.kind === 'files' && text === ''
                return (
                  <div key={field.id} className={wrong ? 'review-row review-row--missing' : 'review-row'}>
                    <dt className={field.label === step.title ? 'visually-hidden' : undefined}>{field.label}</dt>
                    <dd>
                      {/* <bdi> keeps a number or an address in its own order without moving it to the other edge */}
                      {text !== '' && <bdi>{text}</bdi>}
                      {wrong ? (text === '' ? 'חסר' : ` · ${wrong.message}`) : optionalDocument ? 'לא צורף' : text === '' ? '—' : null}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </section>
        )
      })}

      {documents.length > 0 && (
        <div className="note note--info">
          <p className="note-title">מסמכים שלא צורפו כאן</p>
          <p>אפשר להפיק את הטופס גם בלעדיהם, ולצרף אותם למייל בנפרד:</p>
          <ul className="problem-list">
            {documents.map(({ step, field }) => (
              <li key={field.id}>
                <button type="button" className="link" onClick={() => goTo(step.id)}>{field.label}</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer className="screen-nav">
        <button type="button" onClick={() => goTo(form.steps[form.steps.length - 1].id)}>הקודם</button>
        <button type="button" className="primary" disabled={open.length > 0} onClick={onProduce}>הפקת הטופס</button>
      </footer>
      {open.length > 0 && <p className="nav-hint">אפשר להפיק את הטופס אחרי שמשלימים את מה שחסר.</p>}
    </>
  )
}
