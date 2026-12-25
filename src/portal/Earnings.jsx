import { useEffect, useState } from 'react'
import { api } from '../api'
import { dollars, money, shortDate, toCents } from '../money'
import DailyBars, { DailyTable } from './DailyBars'
import { useAction } from './useAction'
import WebLink from './WebLink'

const SHOPS = { weak: 'A weak shop', typical: 'A typical shop', strong: 'A strong shop', own: 'This page so far' }
const DAILY = [['Visits', 'visits'], ['Sales', 'sales']]
const whole = (value) => value.toLocaleString('en-US')

// The table below in one sentence.
function verdict(months) {
  const left = Object.fromEntries(months.map((item) => [item.name, item.result_cents]))
  if (left.strong <= 0) return 'At this price, even a strong shop would lose money on these ads.'
  if (left.typical <= 0) return 'At this price, only a strong shop would earn more than the ads cost.'
  if (left.weak <= 0) return 'At this price, a typical shop would earn more than the ads cost, a weak one would not.'
  return 'At this price, even a weak shop would earn more than the ads cost.'
}

// One month of ads at a price. The server works it out, from published studies and from the product's own page.
export function Estimate({ price, productId = '' }) {
  const [given, setGiven] = useState({ price: dollars(price), ads: '10.00' })
  const [month, setMonth] = useState(null)
  const { run, message } = useAction()
  const priceCents = toCents(given.price)
  const adCents = toCents(given.ads)
  const type = (key) => (event) => setGiven({ ...given, [key]: event.target.value })

  useEffect(() => {
    if (priceCents < 100 || adCents < 100) return undefined
    let active = true
    const timer = setTimeout(() => run(async () => { const found = await api.earnings(priceCents, adCents, productId); if (active) setMonth(found) }), month ? 400 : 0)
    return () => { active = false; clearTimeout(timer) }
  }, [priceCents, adCents, productId])

  return (
    <section aria-label="What a month of ads could bring">
      <h3>What a month of ads could bring</h3>
      <div className="field-grid">
        <label>Price (USD)<input type="number" min="1" step="0.01" value={given.price} onChange={type('price')} /></label>
        <label>Ads per day (USD)<input type="number" min="1" step="0.01" value={given.ads} onChange={type('ads')} /></label>
      </div>
      {message}
      {month && (
        <>
          <p><strong>{verdict(month.months)}</strong> {month.days} days of ads cost {money(month.ads_cents)} and bring about {whole(month.visits)} visits.</p>
          <div className="table-scroll"><table className="records numbers months">
            <thead><tr><th>If it sells like</th><th>Buyers in 100 visits</th><th>Sales</th><th>Left after the ads</th></tr></thead>
            <tbody>{month.months.map((item) => (
              <tr key={item.name}><th scope="row">{SHOPS[item.name]}</th><td>{item.buyers_per_100}</td><td>{whole(item.sales)}</td><td><strong>{money(item.result_cents)}</strong></td></tr>
            ))}</tbody>
          </table></div>
          <p>The ads pay for themselves at this price when {month.even_buyers_per_100} of 100 visitors buy, or with the buyers of a typical shop at a price of about {money(month.even_price_cents)}.</p>
          <details><summary>Where these figures come from</summary>
            <ul>{month.sources.map(({ says, name, url }) => <li key={url}>{says} <WebLink url={url}>{name}</WebLink></li>)}</ul>
            <p className="fine-print">Checked on {shortDate(`${month.checked_on}T12:00:00`)}. These are the results of other shops, not a promise. The card fee is already taken off. Once this product’s page has had 100 visits, its own results are shown too.</p>
          </details>
        </>
      )}
    </section>
  )
}

export default function Earnings({ product }) {
  const { results } = product
  const seen = results && (results.visits > 0 || results.sales > 0)
  return (
    <>
      <h3>So far</h3>
      {results && !seen && <p>{product.live ? 'Nobody has opened the sales page yet.' : 'Visits and sales are counted here once it is on sale.'}</p>}
      {seen && (
        <>
          <dl className="figures">
            {[['Visits', whole(results.visits)], ['Sales', whole(results.sales)], ['Buyers in 100 visits', results.visits > 0 ? ((results.sales / results.visits) * 100).toFixed(1) : '–'], ['Paid by buyers', money(results.sales_cents)]]
              .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <div className="daily-grid spaced">{DAILY.map(([title, field]) => <DailyBars key={field} title={`${title}, last ${results.days.length} days`} field={field} days={results.days} />)}</div>
          <DailyTable days={results.days} columns={DAILY} />
          <p className="fine-print spaced">Counted by our own page without cookies, so somebody who comes back counts again. Search engines and the visits of Facebook’s own programs are left out.</p>
        </>
      )}
      <Estimate price={product.price_cents ?? product.suggested_price_cents ?? 1900} productId={product.id} />
    </>
  )
}
