import { useEffect, useMemo, useRef, useState } from 'react'
import Layout from './components/Layout'
import type { FormDefinition } from './engine/types'
import { useAttachments } from './engine/useAttachments'
import { useDraft } from './engine/useDraft'
import FinishScreen from './screens/FinishScreen'
import ReviewScreen from './screens/ReviewScreen'
import StepScreen from './screens/StepScreen'
import WelcomeScreen from './screens/WelcomeScreen'
import { FINISH, REVIEW, WELCOME, nextScreen, prevScreen, screenOrder } from './screens/screens'

const START_OVER_QUESTION = 'למחוק את מה שמילאתם ולהתחיל מחדש?'
const DELETE_QUESTION = 'למחוק מהמכשיר את הפרטים ואת המסמכים שצירפתם?'

// One form, from its welcome page to the finished document.
export default function FormApp({ form }: { form: FormDefinition }) {
  const order = useMemo(() => screenOrder(form), [form])
  const firstStep = order[1]
  const { draft, persisted, started, setValue, goTo: saveScreen, markSent, reset } = useDraft(form)
  const attachments = useAttachments(form)
  // Every visit opens on the welcome page; the saved place is shown only after the respondent chooses to go on.
  const [leftWelcome, setLeftWelcome] = useState(false)
  const saved = order.includes(draft.screen) ? draft.screen : WELCOME
  const screen = leftWelcome ? saved : WELCOME
  const shownScreen = useRef(screen)
  // The screen the current history entry stands for, so that the browser's back button steps back through the form.
  const historyScreen = useRef(screen)

  useEffect(() => {
    document.title = form.title
  }, [form])

  useEffect(() => {
    if (shownScreen.current === screen) return
    shownScreen.current = screen
    if (historyScreen.current !== screen) {
      historyScreen.current = screen
      try {
        history.pushState({ screen }, '')
      } catch { /* Safari refuses bursts of entries; back then skips a step */ }
    }
    // Every screen has exactly one h1. It takes the focus, so a screen reader starts there.
    const heading = document.querySelector<HTMLElement>('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  }, [screen])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const target = (event.state as { screen?: unknown } | null)?.screen
      const next = typeof target === 'string' && order.includes(target) ? target : WELCOME
      historyScreen.current = next
      if (next === WELCOME) setLeftWelcome(false)
      else {
        saveScreen(next)
        setLeftWelcome(true)
      }
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [order, saveScreen])

  const goTo = (target: string) => {
    saveScreen(target)
    setLeftWelcome(true)
    window.scrollTo(0, 0)
  }

  if (screen === WELCOME) {
    return (
      <WelcomeScreen
        form={form}
        hasSavedDraft={started || saved !== WELCOME}
        onStart={() => {
          void navigator.storage?.persist?.().catch(() => false)
          goTo(firstStep)
        }}
        onContinue={() => goTo(saved === WELCOME ? firstStep : saved)}
        onStartNew={async () => {
          if (!window.confirm(START_OVER_QUESTION)) return
          await attachments.clear()
          reset()
          goTo(firstStep)
        }}
      />
    )
  }

  const step = form.steps.find(candidate => candidate.id === screen)
  return (
    <Layout form={form} screen={screen} persisted={persisted && attachments.persistent}>
      {step && (
        <StepScreen
          key={step.id}
          form={form}
          step={step}
          values={draft.values}
          attachments={attachments}
          setValue={setValue}
          goNext={() => goTo(nextScreen(order, screen))}
          goBack={() => goTo(prevScreen(order, screen))}
        />
      )}
      {screen === REVIEW && (
        <ReviewScreen form={form} values={draft.values} attachments={attachments.attachments} goTo={goTo} onProduce={() => goTo(FINISH)} />
      )}
      {screen === FINISH && (attachments.ready
        ? (
          <FinishScreen
            form={form}
            values={draft.values}
            attachments={attachments.attachments}
            sent={draft.sentAt !== null}
            goTo={goTo}
            markSent={markSent}
            onDelete={async () => {
              if (!window.confirm(DELETE_QUESTION)) return
              // The documents are gone from the device before the page says so: someone who closes the
              // tab the moment the welcome page returns must not leave a bank letter behind.
              await attachments.clear()
              reset()
              setLeftWelcome(false)
              window.scrollTo(0, 0)
            }}
          />
        )
        : <h1>מכינים את הטופס…</h1>)}
    </Layout>
  )
}
