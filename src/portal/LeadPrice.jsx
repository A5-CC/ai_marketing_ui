import { useState } from 'react'
import { api } from '../api'
import { dollars, money, toCents } from '../money'
import { useAction } from './useAction'

function explain(result) {
  if (!result.uses_our_cost) {
    return `This is the market rate alone. Our own ad cost is used once there are ${result.leads_needed} leads and an ad spend; there are ${result.leads} leads so far.`
  }
  if (result.above_market) return 'Our ads cost more than the market rate covers. At this price the customer could find leads cheaper elsewhere, so consider improving the campaign first.'
  return 'The market rate covers our ad cost and markup.'
}

function Calculator({ customer, offering, rates, onReload }) {
  const { inputs, result } = offering.pricing
  const [values, setValues] = useState({ industry: inputs?.industry || '', market: dollars(inputs?.market_rate_cents), markup: String(inputs?.markup_percent ?? 30) })
  const { busy, run, message } = useAction()
  const field = (key) => ({ value: values[key], onChange: (event) => setValues({ ...values, [key]: event.target.value }) })

  function calculate(event) {
    event.preventDefault()
    run(async () => {
      await api.saveLeadPricing(customer.id, offering.id, {
        industry: values.industry, market_rate_cents: values.market ? toCents(values.market) : null, markup_percent: Number(values.markup)
      })
      await onReload()
    })
  }

  return (
    <details className="calculator">
      <summary>Help me choose a price</summary>
      <form className="field-grid" onSubmit={calculate}>
        <label>Industry
          <select required {...field('industry')}>
            <option value="">Choose one</option>
            {Object.entries(rates.industries).map(([name, cents]) => <option key={name} value={name}>{name} ({money(cents)})</option>)}
          </select>
        </label>
        <label>Market rate you know of (optional, USD)<input type="number" min="1" max="5000" step="0.01" placeholder="Replaces the industry average" {...field('market')} /></label>
        <label>Markup on our ad cost (%)<input type="number" min="0" max="500" step="1" required {...field('markup')} /></label>
        <button className="outline-button" type="submit" disabled={busy}>Calculate</button>
      </form>
      {message}
      {result && (
        <>
          <dl className="figures">
            <div><dt>Market rate</dt><dd>{money(result.market_cents)}</dd></div>
            <div><dt>Our ad cost per lead</dt><dd>{result.cost_per_lead_cents === null ? 'No leads yet' : money(result.cost_per_lead_cents)}</dd></div>
            <div><dt>Ad cost plus markup</dt><dd>{result.needed_cents === null ? 'No leads yet' : money(result.needed_cents)}</dd></div>
            <div><dt>Suggested price</dt><dd><strong>{money(result.suggested_cents)}</strong></dd></div>
          </dl>
          <p className="fine-print">{explain(result)} This is only a suggestion. The price is the one you type above.</p>
        </>
      )}
      <p className="fine-print">Industry averages are what US businesses spend on search ads to get one lead. Source: <a href={rates.source_url} target="_blank" rel="noreferrer">{rates.source}</a>, checked {rates.checked_on}.</p>
    </details>
  )
}

export default function LeadPrice({ customer, offering, rates, onReload }) {
  const { price } = offering.pricing
  const [amount, setAmount] = useState('')
  const { busy, run, message } = useAction()

  function sendPrice(event) {
    event.preventDefault()
    if (!window.confirm(`Email ${customer.business_name} a price of ${money(toCents(amount))} per lead for ${offering.name}?`)) return
    run(async () => {
      const { emailed } = await api.setLeadPrice(customer.id, offering.id, toCents(amount))
      setAmount('')
      await onReload()
      if (!emailed) throw new Error('The price is saved, but the email could not be sent. The customer can still accept it in their portal.')
    }, 'Price sent.')
  }

  return (
    <>
      <h4>Lead price</h4>
      <p>
        {price.agreed_cents ? <>They pay <strong>{money(price.agreed_cents, price.currency)}</strong> per lead.</> : price.offered_cents ? 'Nothing can be charged yet.' : <strong>No price set yet.</strong>}
        {price.offered_cents && <> {price.declined ? 'They said no to' : 'Waiting for them to accept'} <strong>{money(price.offered_cents, price.currency)}</strong>.</>}
      </p>
      <form className="inline-form price-form" onSubmit={sendPrice}>
        <label>Price per lead (USD)<input type="number" min="1" max="5000" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <button className="solid-button" type="submit" disabled={busy}>Send price to customer</button>
      </form>
      <p className="fine-print">We email them this price, and they reply yes or no. A yes makes it active, and you get an email with their answer.</p>
      {message}
      <Calculator customer={customer} offering={offering} rates={rates} onReload={onReload} />
    </>
  )
}
