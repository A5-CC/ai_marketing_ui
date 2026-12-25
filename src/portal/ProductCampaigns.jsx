import { useState } from 'react'
import { api } from '../api'
import { count, money, shortDate, toCents } from '../money'

const PLACES = { google: 'Google', facebook: 'Facebook', instagram: 'Instagram' }
const CHANNELS = {
  google: { name: 'Google', title: 'Run it on Google', manager: 'Google Ads', least: 1 },
  meta: { name: 'Meta', title: 'Run it on Facebook and Instagram', manager: 'Meta Ads Manager', least: 5 }
}
const REVIEW = { in_review: (name) => `${name} is checking the ad`, rejected: (name) => `Rejected by ${name}`, problem: (name, manager) => `${name} reports a problem. Open ${manager} to see it` }

function Campaign({ item, product, budgetLeft, busy, act }) {
  const { name, manager } = CHANNELS[item.provider]
  const running = item.status === 'running'
  const changed = Object.entries(item.versions).some(([part, version]) => version !== product.versions[part])
  const start = () => {
    if (window.confirm(`Start this ad? It spends real money: about ${money(item.daily_budget_cents)} a day, until up to ${money(budgetLeft)} more is spent or you stop it.`)) {
      act(() => api.launchCampaign(item.id), `Started. ${name} shows the ad once it has approved it.`)
    }
  }
  return (
    <div className="record">
      <div className="record-head"><strong>{item.headline}</strong><span>{running ? 'Started' : 'Paused'}</span></div>
      <p>{money(item.daily_budget_cents)} a day on {item.places.map((place) => PLACES[place]).join(' and ')}{item.max_click_cents && `, at most ${money(item.max_click_cents)} for one click`} · Spent {money(item.spend_cents)} · {count(item.impressions, 'time')} shown · {count(item.clicks, 'click')}</p>
      {running && item.ends_at && <p>Runs until {shortDate(item.ends_at)} at the latest.</p>}
      {REVIEW[item.review] && <p>{REVIEW[item.review](name, manager)}{item.review_reasons.length > 0 && `: ${item.review_reasons.join(', ')}`}.</p>}
      {item.note && <p><strong>{item.note}</strong></p>}
      {changed && <p><strong>The ad has changed since.</strong> {running ? 'People still see the old one. Stop it and create the new one.' : 'Create it again to run the new one.'}</p>}
      {item.interests && <p className="fine-print">
        Shown to people interested in {item.interests.join(', ')}{item.audience_size && `: about ${item.audience_size.map((size) => size.toLocaleString('en-US')).join(' to ')} people`}.
        {item.unknown_interests.length > 0 && ` Meta does not know these interests, so they are left out: ${item.unknown_interests.join(', ')}.`}
      </p>}
      <div className="button-row">
        {running && <button className="outline-button" type="button" disabled={busy} onClick={() => act(() => api.stopCampaign(item.id), 'Stopped.')}>Stop</button>}
        {!running && product.live && !changed && <button className="outline-button" type="button" disabled={busy} onClick={start}>Start</button>}
        <a href={item.manager_link} target="_blank" rel="noopener noreferrer">View in {manager}</a>
        {item.preview && <a href={item.preview} target="_blank" rel="noopener noreferrer">See the ad</a>}
      </div>
    </div>
  )
}

export default function ProductCampaigns({ provider, product, campaigns, channels, busy, act }) {
  const [daily, setDaily] = useState('')
  const [click, setClick] = useState('1.00')
  const { name, title, least } = CHANNELS[provider]
  const connected = channels.includes(provider)
  const all = campaigns.filter((item) => item.product_id === product.id)
  const own = all.filter((item) => item.provider === provider)
  // One limit covers Google and Meta together.
  const promised = all.reduce((total, item) => total + Math.max(item.spend_cents, item.total_budget_cents || 0), 0)
  const budgetLeft = Math.max((product.ad_spend_limit_cents || 0) - promised, 0)
  const create = (event) => {
    event.preventDefault()
    const budget = { provider, daily_budget_cents: toCents(daily), ...(provider === 'google' && { max_click_cents: toCents(click) }) }
    act(() => api.createCampaign(product.id, budget), `The ad is on ${name}, paused. Nothing is spent until you start it.`)
  }
  return (
    <>
      <h3>{title}</h3>
      {!connected && <p>{name} Ads is not connected yet, so ads cannot be started from here.{provider === 'meta' && ' Until then, download the picture and copy the text to use them yourself.'}</p>}
      {connected && !product.live && <p>Put the product on sale first, so the ad has a page to lead to.</p>}
      {connected && product.live && (
        <>
          <p>The ad is created <strong>paused</strong>. Nothing is shown and nothing is spent until you start it. {product.ad_spend_limit_cents > 0 ? `${money(budgetLeft)} of the ad spend limit is free. The limit covers Google and Meta together.` : 'Set an ad spend limit under “Price and sale” before you start it.'}</p>
          <form className="inline-form" onSubmit={create}>
            <label>Budget per day (USD)<input type="number" min={least} step="0.01" required value={daily} onChange={(event) => setDaily(event.target.value)} /></label>
            {provider === 'google' && <label>Most for one click (USD)<input type="number" min="0.1" step="0.01" required value={click} onChange={(event) => setClick(event.target.value)} /></label>}
            <button className="outline-button" type="submit" disabled={busy}>{busy ? 'Working…' : `Create on ${name}, paused`}</button>
          </form>
        </>
      )}
      {own.map((item) => <Campaign key={item.id} item={item} product={product} budgetLeft={budgetLeft} busy={busy} act={act} />)}
      {connected && own.length > 0 && <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.syncCampaigns(), 'Up to date.')}>Get the latest from {name}</button>}
    </>
  )
}
