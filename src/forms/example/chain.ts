import type { FormDefinition, Values } from '../../engine/types'

// An invented form for the tests, with a chain of questions that crosses from one step to the next: is there
// work, is it abroad, in which country, and its permit. Each is shown by the answer to the one before it.
// The form is not in the registry, so it has no address and writes no file to samples/.
export const chain: FormDefinition = {
  id: 'chain',
  version: 1,
  title: 'פרטי עבודה',
  source: { owner: 'ארגון לדוגמה', document: 'טופס בדוי, שנכתב כדי לבדוק שאלות שתלויות זו בזו' },
  welcome: { paragraphs: ['זה טופס לדוגמה.'] },
  steps: [
    {
      id: 'work',
      title: 'עבודה',
      fields: [
        { kind: 'text', id: 'fullName', label: 'שם מלא', required: true },
        {
          kind: 'choice',
          id: 'employed',
          label: 'יש לך עבודה כרגע?',
          required: true,
          options: [{ id: 'yes', label: 'כן' }, { id: 'no', label: 'לא' }],
        },
        {
          kind: 'choice',
          id: 'abroad',
          label: 'העבודה בחו״ל?',
          required: true,
          options: [{ id: 'yes', label: 'כן' }, { id: 'no', label: 'לא' }],
          showWhen: { field: 'employed', is: 'yes' },
        },
      ],
    },
    {
      id: 'place',
      title: 'מקום העבודה',
      fields: [
        { kind: 'text', id: 'country', label: 'באיזו מדינה?', required: true, maxLength: 30, showWhen: { field: 'abroad', is: 'yes' } },
        { kind: 'files', id: 'permit', label: 'צילום אישור העבודה', showWhen: { field: 'country', filled: true } },
      ],
    },
  ],
  output: { fileName: 'פרטי עבודה - {fullName} - {country}' },
  delivery: {
    recipient: { name: 'ארגון לדוגמה', email: 'work@example.org' },
    subject: 'פרטי עבודה: {fullName} {country}',
    body: ['שלום,', 'מצורף הטופס של {fullName}.', '{country}'],
  },
}

/** Every question of the chain is answered and shown. */
export const chainSample: Values = { fullName: 'דנה לדוגמה', employed: 'yes', abroad: 'yes', country: 'צרפת' }
