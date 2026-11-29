import { SITE } from '../site'

// The builder's credit, the last row of every page: a plain link, set apart from the screen's buttons.
export default function Credit() {
  return (
    <p className="credit">
      <a href={SITE.credit.href} target="_blank" rel="noopener">{SITE.credit.text}</a>
    </p>
  )
}
