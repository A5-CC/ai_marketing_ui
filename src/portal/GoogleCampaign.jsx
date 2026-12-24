import { useState } from 'react'
import { api } from '../api'
import { dollars, money, toCents } from '../money'

const AD_STATE = { in_review: 'Google is checking it', approved: 'Approved', approved_limited: 'Approved with limits', rejected: 'Rejected by Google', removed: 'Removed' }

export function adState({ state, topics }) {
  return `${AD_STATE[state] || state}${topics.length ? `: ${topics.join(', ')}` : ''}`
}

function Budget({ google, busy, label, onSave }) {
  const [daily, setDaily] = useState(dollars(google?.daily_budget_cents))
  const [click, setClick] = useState(dollars(google?.max_click_cents))
  const field = (value, set) => ({ type: 'number', min: 0.1, step: 0.01, required: true, value, onChange: (event) => set(event.target.value) })
  const save = (event) => { event.preventDefault(); onSave({ daily_budget_cents: toCents(daily), max_click_cents: toCents(click) }) }
  return (
    <form className="field-grid" onSubmit={save}>
      <label>Budget per day (USD)<input {...field(daily, setDaily)} min={1} /></label>
      <label>Most for one click (USD)<input {...field(click, setClick)} /></label>
      <button className="outline-button" type="submit" disabled={busy}>{busy ? 'Working…' : label}</button>
      <p className="fine-print">Google may spend up to twice the daily budget on a busy day, but not more than about 30 times the daily budget in a month.</p>
    </form>
  )
}

export default function GoogleCampaign({ customer, offering, busy, act }) {
  const { google, launch_steps: steps } = offering
  const ids = [customer.id, offering.id]

  if (!google) {
    if (!steps.every(({ done }) => done)) return null
    return (
      <>
        <h4>Put these ads on Google</h4>
        <p>They are created <strong>paused</strong>. Nothing is shown and nothing is spent until you start them.</p>
        <Budget busy={busy} label="Create on Google, paused" onSave={(budget) => act(() => api.putAdsOnGoogle(...ids, budget), 'The ads are on Google, paused.')} />
      </>
    )
  }

  const running = google.state === 'running'
  const start = () => {
    if (window.confirm(`Start these ads? This spends real money: about ${money(google.daily_budget_cents)} a day, and up to ${money(google.max_click_cents)} for one click.`)) {
      act(() => api.startAds(...ids), 'The ads are started. Google shows them once it has approved them.')
    }
  }
  return (
    <>
      <div className="record-head"><h4>On Google</h4><span>{running ? 'Started' : 'Paused'}</span></div>
      <p>{running ? 'Google shows the approved ads.' : 'Nothing is shown and nothing is spent.'} {money(google.daily_budget_cents)} a day, at most {money(google.max_click_cents)} for one click.</p>
      {google.outdated && (
        <p><strong>The ads or the place have changed here.</strong> Google still has the old ones.{' '}
          <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.resendAds(...ids), 'Google has the new ads.')}>Send the new ones to Google</button>
        </p>
      )}
      <div className="button-row">
        {running
          ? <button className="outline-button" type="button" disabled={busy} onClick={() => act(() => api.pauseAds(...ids), 'The ads are paused.')}>Pause the ads</button>
          : <button className="outline-button" type="button" disabled={busy} onClick={start}>Start the ads</button>}
        <a href={google.link} target="_blank" rel="noopener noreferrer">View in Google Ads</a>
        <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.syncGoogleAds(), 'Up to date.')}>Get the latest from Google</button>
      </div>
      <details className="calculator">
        <summary>Change the budget</summary>
        <Budget key={`${google.daily_budget_cents}/${google.max_click_cents}`} google={google} busy={busy} label="Save budget" onSave={(budget) => act(() => api.changeAdBudget(...ids, budget), 'Budget saved on Google.')} />
      </details>
    </>
  )
}
