import type { FormDefinition } from '../../engine/types'

// An invented form, not anybody's real one. It exists so that every kind of field, a condition and the
// summary output are always exercised by the tests, and as a pattern to copy when adding a form.
// It is not on the list at /; its own address, /example, works.
export const example: FormDefinition = {
  id: 'example',
  version: 1,
  title: 'הרשמה לסדנה',
  source: { owner: 'ארגון לדוגמה', document: 'טופס בדוי, שנכתב כדי להדגים את סוגי השדות' },
  listed: false,
  welcome: {
    paragraphs: ['זה טופס לדוגמה. אין מאחוריו ארגון אמיתי, והוא לא נשלח לאף אחד.'],
    bring: ['צילום תעודת סטודנט, אם יש'],
    estimate: 'המילוי לוקח כדקה.',
  },
  steps: [
    {
      id: 'participant',
      title: 'פרטי המשתתף',
      fields: [
        { kind: 'text', id: 'fullName', label: 'שם מלא', required: true, maxLength: 50, autoComplete: 'name' },
        { kind: 'text', id: 'mobile', label: 'טלפון נייד', format: 'mobile', required: true, autoComplete: 'tel' },
        { kind: 'text', id: 'email', label: 'אימייל', format: 'email', autoComplete: 'email' },
        { kind: 'date', id: 'workshopDate', label: 'תאריך הסדנה', required: true },
      ],
    },
    {
      id: 'preferences',
      title: 'העדפות',
      intro: ['כמה שאלות כדי להתאים את הסדנה למשתתפים.'],
      fields: [
        {
          kind: 'choice',
          id: 'session',
          label: 'מועד מועדף',
          required: true,
          options: [
            { id: 'morning', label: 'בוקר', detail: ['9:00 עד 12:00.'] },
            { id: 'evening', label: 'ערב', detail: ['18:00 עד 21:00.'] },
          ],
        },
        {
          kind: 'multiChoice',
          id: 'topics',
          label: 'נושאים שמעניינים אותי',
          hint: 'אפשר לסמן יותר מאחד.',
          options: [
            { id: 'basics', label: 'יסודות' },
            { id: 'automation', label: 'אוטומציה' },
            { id: 'other', label: 'נושא אחר' },
          ],
        },
        { kind: 'text', id: 'otherTopic', label: 'איזה נושא?', required: true, maxLength: 60, showWhen: { field: 'topics', is: 'other' } },
        { kind: 'longText', id: 'notes', label: 'הערות', maxLength: 600 },
        {
          kind: 'note',
          id: 'eveningNote',
          tone: 'warning',
          paragraphs: ['בסדנת הערב מספר המקומות מוגבל.'],
          showWhen: { field: 'session', is: 'evening' },
        },
      ],
    },
    {
      id: 'approval',
      title: 'אישור',
      fields: [
        { kind: 'files', id: 'studentCard', label: 'צילום תעודת סטודנט', hint: 'למי שמבקש הנחת סטודנט.', maxFiles: 2 },
        // Two questions with the same answers on one step: the commonest thing a form has.
        {
          kind: 'choice',
          id: 'attendedBefore',
          label: 'השתתפת בעבר בסדנה שלנו?',
          required: true,
          options: [{ id: 'yes', label: 'כן' }, { id: 'no', label: 'לא' }],
        },
        {
          kind: 'choice',
          id: 'needsParking',
          label: 'צריך לשמור לך חניה?',
          required: true,
          options: [{ id: 'yes', label: 'כן' }, { id: 'no', label: 'לא' }],
        },
        { kind: 'confirm', id: 'terms', label: 'קראתי את תנאי ההשתתפות ואני מסכים/ה להם.', required: true },
        { kind: 'signature', id: 'signature', label: 'חתימה', required: true },
        { kind: 'date', id: 'signedOn', label: 'תאריך החתימה', required: true, defaultToday: true },
      ],
    },
  ],
  output: { fileName: 'הרשמה לסדנה - {fullName}' },
  delivery: {
    recipient: { name: 'מארגני הסדנה', email: 'workshop@example.org' },
    subject: 'הרשמה לסדנה - {fullName}',
    body: ['שלום,', 'מצורף טופס ההרשמה שלי.', '{fullName}'],
    note: 'את הטופס שולחים עד שבוע לפני הסדנה.',
  },
}
