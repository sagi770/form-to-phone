import Credit from '../components/Credit'
import { listedForms } from '../forms/registry'
import { SITE } from '../site'

// The list of forms, for a project that has more than one.
export default function ChooserScreen() {
  return (
    <main className="welcome">
      <p className="eyebrow">טפסים למילוי בטלפון</p>
      <h1>{SITE.name}</h1>
      <ul className="form-list">
        {listedForms().map(form => (
          <li key={form.id}>
            <a className="form-card" href={`/${form.id}`}>
              <span className="form-card-title">{form.title}</span>
              <span className="form-card-owner">{form.source.owner}</span>
            </a>
          </li>
        ))}
      </ul>
      <Credit />
    </main>
  )
}
