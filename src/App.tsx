import { useEffect, useState } from 'react'
import FormApp from './FormApp'
import { formForPath } from './routing'
import ChooserScreen from './screens/ChooserScreen'
import { SITE } from './site'

// The address picks the form. Screens inside a form keep the address, so it is read once.
export default function App() {
  const [form] = useState(() => formForPath(window.location.pathname))
  useEffect(() => {
    if (form === null) document.title = SITE.name
  }, [form])
  return form === null ? <ChooserScreen /> : <FormApp form={form} />
}
