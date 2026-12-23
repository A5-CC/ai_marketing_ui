import { money, shortDate } from '../money'

function cost(charge) {
  if (!charge) return 'Not charged yet'
  return `Cost: ${money(charge.amount_cents, charge.currency)}${charge.status === 'succeeded' ? '' : ' (not paid yet)'}`
}

// One lead, as both customers and staff see it. Its cost is shown here and never in the email about the lead.
export default function LeadRecord({ status, note, date, charge, summary, contact, answers, children }) {
  return (
    <article className="record">
      <div className="record-head"><strong>{contact?.name || status}</strong><span>{[note, shortDate(date), cost(charge)].join(' · ')}</span></div>
      <p>{summary}</p>
      {contact && <p><a href={`mailto:${contact.email}`}>{contact.email}</a>{contact.phone && <> · <a href={`tel:${contact.phone}`}>{contact.phone}</a></>}</p>}
      {answers && <details><summary>What they told us</summary><dl>{answers.map((item) => <div key={item.question}><dt>{item.question}</dt><dd>{item.answer.join(', ') || 'No answer'}</dd></div>)}</dl></details>}
      {children}
    </article>
  )
}
