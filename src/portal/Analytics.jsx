import { useEffect, useState } from 'react'
import { api } from '../api'
import { money, shortDate } from '../money'
import DailyBars from './DailyBars'
import { useAction } from './useAction'

const PERIODS = [7, 30, 90]
const DAILY = [['Form visits', 'visits'], ['Forms sent', 'responses'], ['Leads', 'leads']]
const whole = (value) => value.toLocaleString('en-US')
const perLead = ({ ad_spend_cents: spent, leads }) => (spent > 0 && leads > 0 ? money(spent / leads) : '–')
const share = (part, all) => (all > 0 ? `${((part / all) * 100).toFixed(1)}%` : '–')

function Totals({ products }) {
  const total = Object.fromEntries(['ad_spend_cents', 'impressions', 'clicks', 'visits', 'responses', 'leads'].map((key) => [key, products.reduce((sum, item) => sum + item[key], 0)]))
  const tiles = [
    ['Spent on ads', money(total.ad_spend_cents)], ['Times shown', whole(total.impressions)], ['Clicks', whole(total.clicks), `${share(total.clicks, total.impressions)} of times shown`],
    ['Form visits', whole(total.visits)], ['Forms sent', whole(total.responses), `${share(total.responses, total.visits)} of visits`], ['Leads', whole(total.leads), `${share(total.leads, total.responses)} of forms sent`],
    ['Ad cost per lead', perLead(total)]
  ]
  return (
    <section className="card">
      <h2>All ads, since the start</h2>
      <dl className="figures">{tiles.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{note && <dd className="fine-print">{note}</dd>}</div>)}</dl>
      <p className="fine-print spaced">Spend, times shown and clicks are the totals typed in from Google Ads on the Customer leads page. Visits, forms sent and leads are counted by our own forms.</p>
    </section>
  )
}

// Visits, forms sent and leads that did not come through one of the ad links.
function notFromAds(item) {
  const rest = Object.fromEntries(DAILY.map(([, key]) => [key, item[key] - item.ads.reduce((sum, ad) => sum + ad[key], 0)]))
  return item.ads.length && Object.values(rest).some((value) => value > 0) ? [{ number: 'other', name: 'Not from one of these ads', ...rest }] : []
}

function Products({ products }) {
  return (
    <section className="card">
      <h2>By product or service</h2>
      <div className="table-scroll"><table className="records numbers">
        <thead><tr><th>Product or service</th><th>Spent</th><th>Shown</th><th>Clicks</th><th>Visits</th><th>Sent</th><th>Leads</th><th>Per lead</th></tr></thead>
        {products.map((item) => (
          <tbody key={`${item.customer_id}/${item.offering_id}`}>
            <tr>
              <th scope="row"><strong>{item.name}</strong><small>{item.business_name} · {item.ad_area}{item.entered_at && ` · totals from ${shortDate(item.entered_at)}`}</small></th>
              <td>{money(item.ad_spend_cents)}</td><td>{whole(item.impressions)}</td><td>{whole(item.clicks)}</td><td>{whole(item.visits)}</td><td>{whole(item.responses)}</td><td>{whole(item.leads)}</td><td>{perLead(item)}</td>
            </tr>
            {[...item.ads.map((ad) => ({ ...ad, name: `Ad ${ad.number}: ${ad.headline}` })), ...notFromAds(item)].map((ad) => (
              <tr className="sub-row" key={ad.number}><th scope="row">{ad.name}</th><td /><td /><td /><td>{whole(ad.visits)}</td><td>{whole(ad.responses)}</td><td>{whole(ad.leads)}</td><td /></tr>
            ))}
          </tbody>
        ))}
      </table></div>
    </section>
  )
}

export default function Analytics() {
  const [data, setData] = useState(null)
  const [length, setLength] = useState(30)
  const { busy, run, message } = useAction()
  useEffect(() => { run(async () => setData(await api.adAnalytics(length))) }, [length])

  if (!data) return message || <p className="loading" role="status">Loading ad analytics…</p>
  return (
    <>
      <Totals products={data.products} />
      <section className="card" aria-busy={busy}>
        <div className="record-head">
          <h2>Day by day</h2>
          <div className="periods" role="group" aria-label="Period">{PERIODS.map((days) => <button key={days} type="button" className={days === length ? 'outline-button active' : 'outline-button'} aria-pressed={days === length} onClick={() => setLength(days)}>{days} days</button>)}</div>
        </div>
        {message}
        <div className="daily-grid">{DAILY.map(([title, field]) => <DailyBars key={field} title={title} field={field} days={data.days} />)}</div>
        <details className="spaced"><summary>Show as a table</summary>
          <div className="table-scroll"><table className="records numbers">
            <thead><tr><th>Day</th>{DAILY.map(([title]) => <th key={title}>{title}</th>)}</tr></thead>
            <tbody>{[...data.days].reverse().map((day) => <tr key={day.day}><td>{shortDate(`${day.day}T12:00:00`)}</td>{DAILY.map(([, field]) => <td key={field}>{whole(day[field])}</td>)}</tr>)}</tbody>
          </table></div>
        </details>
      </section>
      {data.products.length > 0 && <Products products={data.products} />}
      <section className="card">
        <h2>Google Analytics</h2>
        <p>{data.google_analytics ? 'The forms send visits and sent forms to Google Analytics. No names, emails or answers are sent.' : 'Not connected yet. The forms do not send anything to Google Analytics.'}</p>
        <a className="outline-button" href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Open Google Analytics</a>
        <p className="fine-print spaced">Sign in there as info@atom5engineering.com.</p>
      </section>
    </>
  )
}
