import Credit from '../components/Credit'
import { keepDays } from '../engine/draft'
import type { FormDefinition } from '../engine/types'

interface WelcomeProps {
  form: FormDefinition
  hasSavedDraft: boolean
  onStart: () => void
  onContinue: () => void
  onStartNew: () => void | Promise<void>
}

// The first page: what this is, whose form it is, what to have at hand, and what happens to the details.
export default function WelcomeScreen({ form, hasSavedDraft, onStart, onContinue, onStartNew }: WelcomeProps) {
  const { welcome, source } = form
  return (
    <main className="welcome">
      <p className="eyebrow">טופס למילוי בטלפון</p>
      <h1>{form.title}</h1>
      <p className="welcome-source">{source.owner}</p>

      {hasSavedDraft && (
        <div className="resume-panel">
          <p className="resume-status">יש במכשיר הזה טופס שהתחלתם למלא.</p>
          <div className="button-stack">
            <button type="button" className="primary" onClick={onContinue}>המשך מהמקום שבו עצרתי</button>
            <button type="button" onClick={() => void onStartNew()}>התחלה מחדש</button>
          </div>
        </div>
      )}

      {welcome.paragraphs.map(text => <p key={text}>{text}</p>)}

      {welcome.bring && welcome.bring.length > 0 && (
        <>
          <h2>מה כדאי להכין</h2>
          <ul className="bring-list">{welcome.bring.map(item => <li key={item}>{item}</li>)}</ul>
        </>
      )}

      <aside className="note note--info">
        <p className="note-title">הפרטים נשארים אצלכם</p>
        <p>מה שתמלאו ותצרפו נשמר רק במכשיר הזה, עד {keepDays(form)} ימים, ולא נשלח לשום שרת. הקובץ נבנה בטלפון, ואתם שולחים אותו בעצמכם.</p>
      </aside>

      <div className="welcome-start">
        {welcome.estimate !== undefined && <p className="estimate">{welcome.estimate}</p>}
        {!hasSavedDraft && <button type="button" className="primary" onClick={onStart}>התחלה</button>}
      </div>

      <p className="disclaimer">
        זו גרסה למילוי בטלפון של {source.document}. היא אינה אתר רשמי של {source.owner}; הטופס שיוצא ממנה הוא הטופס המקורי.
      </p>
      <Credit />
    </main>
  )
}
