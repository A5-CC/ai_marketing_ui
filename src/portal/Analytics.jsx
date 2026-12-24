import { useState } from 'react'
import { money, shortDate } from '../money'
import DailyBars from './DailyBars'

const PERIODS = [7, 30, 90]
const DAILY = [['Form visits', 'visits'], ['Forms sent', 'responses'], ['Leads', 'leads']]
const whole = (value) => value.toLocaleString('en-US')
const perLead = ({ ad_spend_cents: spent, leads }) => (spent > 0 && leads > 0 ? money(spent / leads) : '–')
const share = (part, all) => (all > 0 ? `${((part / all) * 100).toFixed(1)}%` : '–')
const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)

export function AdTotals({ products }) {
  const total = Object.fromEntries(['ad_spend_cents', 'impressions', 'clicks', 'visits', 'responses', 'leads'].map((key) => [key, sum(products, key)]))
  const tiles = [
    ['Spent on ads', money(total.ad_spend_cents)], ['Times shown', whole(total.impressions)], ['Clicks', whole(total.clicks), `${share(total.clicks, total.impressions)} of times shown`],
    ['Form visits', whole(total.visits)], ['Forms sent', whole(total.responses), `${share(total.responses, total.visits)} of visits`], ['Leads', whole(total.leads), `${share(total.leads, total.responses)} of forms sent`],
    ['Ad cost per lead', perLead(total)]
  ]
  return <dl className="figures">{tiles.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{note && <dd className="fine-print">{note}</dd>}</div>)}</dl>
}

// Visits, forms sent and leads that did not come through one of the ad links.
function notFromAds(item) {
  const rest = Object.fromEntries(DAILY.map(([, key]) => [key, item[key] - sum(item.ads, key)]))
  return item.ads.length && Object.values(rest).some((value) => value > 0) ? [{ number: 'other', name: 'Not from one of these ads', ...rest }] : []
}

function ByProduct({ products }) {
  return (
    <div className="table-scroll"><table className="records numbers">
      <thead><tr><th>Product or service</th><th>Spent</th><th>Shown</th><th>Clicks</th><th>Visits</th><th>Sent</th><th>Leads</th><th>Per lead</th></tr></thead>
      {products.map((item) => (
        <tbody key={item.offering_id}>
          <tr>
            <th scope="row"><strong>{item.name}</strong><small>{item.ad_area}{item.entered_at && ` · totals from ${shortDate(item.entered_at)}`}</small></th>
            <td>{money(item.ad_spend_cents)}</td><td>{whole(item.impressions)}</td><td>{whole(item.clicks)}</td><td>{whole(item.visits)}</td><td>{whole(item.responses)}</td><td>{whole(item.leads)}</td><td>{perLead(item)}</td>
          </tr>
          {[...item.ads.map((ad) => ({ ...ad, name: `Ad ${ad.number}: ${ad.headline}` })), ...notFromAds(item)].map((ad) => (
            <tr className="sub-row" key={ad.number}><th scope="row">{ad.name}</th><td /><td /><td /><td>{whole(ad.visits)}</td><td>{whole(ad.responses)}</td><td>{whole(ad.leads)}</td><td /></tr>
          ))}
        </tbody>
      ))}
    </table></div>
  )
}

function DayByDay({ products }) {
  const [length, setLength] = useState(30)
  const [chosen, setChosen] = useState('')
  const shown = chosen ? products.filter((item) => item.offering_id === chosen) : products
  const days = products[0].days.map(({ day }, index) => ({ day, ...Object.fromEntries(DAILY.map(([, key]) => [key, sum(shown.map((item) => item.days[index]), key)])) })).slice(-length)
  return (
    <>
      <div className="record-head daily-head">
        <h4>Day by day</h4>
        <div className="periods">
          {products.length > 1 && (
            <select aria-label="Product or service" value={chosen} onChange={(event) => setChosen(event.target.value)}>
              <option value="">All products and services</option>
              {products.map((item) => <option key={item.offering_id} value={item.offering_id}>{item.name}</option>)}
            </select>
          )}
          <div className="periods" role="group" aria-label="Period">{PERIODS.map((period) => <button key={period} type="button" className={period === length ? 'outline-button active' : 'outline-button'} aria-pressed={period === length} onClick={() => setLength(period)}>{period} days</button>)}</div>
        </div>
      </div>
      <div className="daily-grid">{DAILY.map(([title, field]) => <DailyBars key={field} title={title} field={field} days={days} />)}</div>
      <details className="spaced"><summary>Show as a table</summary>
        <div className="table-scroll"><table className="records numbers">
          <thead><tr><th>Day</th>{DAILY.map(([title]) => <th key={title}>{title}</th>)}</tr></thead>
          <tbody>{[...days].reverse().map((day) => <tr key={day.day}><td>{shortDate(`${day.day}T12:00:00`)}</td>{DAILY.map(([, field]) => <td key={field}>{whole(day[field])}</td>)}</tr>)}</tbody>
        </table></div>
      </details>
    </>
  )
}

// The ads of one customer: their totals, each product or service with its ads, and the last days.
export function CustomerAnalytics({ products }) {
  return (
    <section className="offering" aria-label="Ad analytics">
      <h3>Ad analytics</h3>
      <div className="spaced"><AdTotals products={products} /></div>
      <h4>By product or service</h4>
      <ByProduct products={products} />
      <DayByDay products={products} />
      <p className="fine-print spaced">Spent, times shown and clicks are the totals typed in below for each product or service. Visits, forms sent and leads are counted by our own forms.</p>
    </section>
  )
}

export function AllAds({ products, connected }) {
  return (
    <section className="card">
      <h2>All customers’ ads, since the start</h2>
      <AdTotals products={products} />
      <p className="fine-print spaced">{connected ? 'The forms also send visits and sent forms to Google Analytics, without names, emails or answers.' : 'Google Analytics is not connected yet.'} <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Open Google Analytics</a> and sign in as info@atom5engineering.com.</p>
    </section>
  )
}
