import type { ReactNode } from 'react'
import { keepDays } from '../engine/draft'
import type { FormDefinition } from '../engine/types'
import { FINISH, REVIEW, progressPercent, screenOrder } from '../screens/screens'
import Credit from './Credit'

interface LayoutProps {
  form: FormDefinition
  screen: string
  persisted: boolean
  children: ReactNode
}

// The frame around every screen after the welcome page: the form's name, where you are, and whether
// the answers are being kept on this device.
export default function Layout({ form, screen, persisted, children }: LayoutProps) {
  const order = screenOrder(form)
  const stepIndex = form.steps.findIndex(step => step.id === screen)
  const place = stepIndex >= 0 ? `שלב ${stepIndex + 1} מתוך ${form.steps.length}` : screen === REVIEW ? 'בדיקה' : screen === FINISH ? 'סיום' : ''
  return (
    <div className="shell">
      <header className="shell-header">
        <div className="shell-bar">
          <p className="shell-title">{form.title}</p>
          <p className="shell-place">{place}</p>
        </div>
        <div className="progress" role="progressbar" aria-label="התקדמות בטופס" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent(order, screen)}>
          <div className="progress-fill" style={{ inlineSize: `${progressPercent(order, screen)}%` }} />
        </div>
        <p className={persisted ? 'save-line' : 'save-line save-line--warning'}>
          {persisted
            ? `נשמר במכשיר הזה בלבד, עד ${keepDays(form)} ימים.`
            : 'שימו לב: הדפדפן לא מאפשר שמירה. מה שמילאתם יימחק אם הלשונית תיסגר.'}
        </p>
      </header>
      <main className="shell-main">{children}</main>
      <Credit />
    </div>
  )
}
