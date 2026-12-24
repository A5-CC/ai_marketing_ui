import { useEffect, useState } from 'react'
import { api } from '../api'
import { money, shortDate } from '../money'
import { AllAds, CustomerAnalytics } from './Analytics'
import LeadPrice from './LeadPrice'
import LeadRecord from './LeadRecord'
import MarketIdeas from './MarketIdeas'
import { AdResults, OfferingAds, OfferingForm } from './OfferingAds'
import ProductStatus from './ProductStatus'
import ProductWorkspace from './ProductWorkspace'
import { useAction } from './useAction'

export const STAFF_TABS = [['products', 'Digital products'], ['leads', 'Customer leads']]

const RESPONSE_STATUS = { received: 'Not checked yet', needs_review: 'Needs your review', match: 'Lead', no_match: 'Not a match', spam: 'Spam', duplicate: 'Duplicate', service_stopped: 'Service stopped' }
const LEAD_STATUS = { awaiting_charge: 'Waiting to be charged', payment_failed: 'Card declined', paid: 'Paid, email not sent', delivered: 'Paid and sent' }

// Customers type these addresses, so only a normal web address becomes a link.
function WebLink({ url }) {
  return /^https?:\/\//i.test(url || '') ? <a href={url} target="_blank" rel="noopener noreferrer">{url}</a> : url || 'Not given'
}

function Details({ rows }) {
  return <dl className="signup-details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not given'}</dd></div>)}</dl>
}

function Offering({ customer, offering, rates, onReload }) {
  const { busy, run, message } = useAction()
  const act = (work, done) => run(async () => { await work(); await onReload() }, done)
  const waiting = offering.responses.filter((item) => ['received', 'needs_review'].includes(item.data.status))

  return (
    <section className="offering" aria-label={offering.name}>
      <div className="record-head"><h3>{offering.name}</h3><ProductStatus price={offering.pricing.price} service={customer.service} /></div>
      <Details rows={[
        ['What they offer', offering.description], ['What they cannot or do not do', offering.limitations],
        ['Address or city', offering.location], ['Where they work', offering.service_area],
        ['Their web page for it', <WebLink url={offering.product_url} />], ['Added', shortDate(offering.created_at)], ['Last changed', shortDate(offering.updated_at)]
      ]} />

      <LeadPrice customer={customer} offering={offering} rates={rates} onReload={onReload} />

      <OfferingForm customer={customer} offering={offering} busy={busy} run={run} act={act} />
      <OfferingAds customer={customer} offering={offering} busy={busy} act={act} />
      <AdResults customer={customer} offering={offering} busy={busy} act={act} />
      {message}

      {waiting.length > 0 && <h4>Waiting for your review</h4>}
      {waiting.map((item) => (
        <div className="record" key={item.id}>
          <div className="record-head"><strong>{item.data.contact.name}</strong><span>{RESPONSE_STATUS[item.data.status]} · {shortDate(item.created_at)}</span></div>
          <p>{item.data.contact.email}{item.data.contact.phone && ` · ${item.data.contact.phone}`}</p>
          <dl>{item.data.answers.map((answer) => <div key={answer.question}><dt>{answer.question}</dt><dd>{answer.answer.join(', ') || 'No answer'}</dd></div>)}</dl>
          {item.data.reasons?.length > 0 && <p className="fine-print">{item.data.reasons.join(' ')}</p>}
          <div className="button-row">
            <button className="outline-button" type="button" disabled={busy} onClick={() => { if (window.confirm(`Send this lead to ${customer.business_name} and charge their card?`)) act(() => api.reviewResponse(customer.id, item.id, true), 'Approved.') }}>Approve and charge</button>
            <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.reviewResponse(customer.id, item.id, false), 'Marked as not a match.')}>Not a match</button>
          </div>
        </div>
      ))}

      <h4>Leads</h4>
      {!offering.leads.length && <p>No leads yet.</p>}
      {offering.leads.map((lead) => (
        <LeadRecord key={lead.id} {...lead.data} note={LEAD_STATUS[lead.data.status]} date={lead.created_at} charge={lead.charge}>
          {lead.data.status !== 'delivered' && <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.deliverLead(customer.id, lead.id))}>{lead.data.status === 'paid' ? 'Send email again' : 'Try the charge again'}</button>}
        </LeadRecord>
      ))}
    </section>
  )
}

function Customer({ customer, analytics, rates, onReload }) {
  const { details } = customer
  return (
    <section className="card">
      <h2>{customer.business_name}</h2>
      <Details rows={[
        ['Login email', customer.email], ['Other emails that can reach us', details.extra_emails?.join(', ') || 'None'], ['Website', <WebLink url={details.website_url} />],
        ['Service', customer.service === 'active' ? 'On' : 'Stopped'], ['Signed up', shortDate(details.created_at)]
      ]} />
      {!customer.offerings.length && <p>No products or services yet.</p>}
      {analytics?.length > 0 && <CustomerAnalytics products={analytics} />}
      {customer.offerings.map((offering) => <Offering key={offering.id} customer={customer} offering={offering} rates={rates} onReload={onReload} />)}
    </section>
  )
}

function CustomerLeads() {
  const [customers, setCustomers] = useState(null)
  const { run, message } = useAction()
  const [rates, setRates] = useState(null)
  const [ads, setAds] = useState(null)
  const adsAction = useAction()
  // The analytics take longer to add up, so the customers do not wait for them.
  const loadAds = () => adsAction.run(async () => setAds(await api.adAnalytics()))
  const load = async () => { loadAds(); setCustomers(await api.customers()) }
  useEffect(() => { run(async () => { setRates(await api.leadMarketRates()); await load() }) }, [])

  if (!customers) return message || <p className="loading" role="status">Loading customers…</p>
  if (!customers.length) return <section className="card"><h2>No customers yet</h2><p>Businesses appear here once they sign up and verify their email.</p></section>
  const unpriced = customers.flatMap((customer) => customer.offerings
    .filter(({ pricing: { price } }) => !price.agreed_cents && (!price.offered_cents || price.declined))
    .map(({ id, name, pricing: { price } }) => ({ key: `${customer.id}/${id}`, name: `${customer.business_name}, ${name}${price.declined ? ` (said no to ${money(price.offered_cents, price.currency)})` : ''}` })))
  return (
    <>
      {unpriced.length > 0 && <section className="card highlight"><h2>Waiting for a lead price</h2><ul>{unpriced.map(({ key, name }) => <li key={key}>{name}</li>)}</ul><p className="fine-print">Their ads cannot start until you set the price below and the customer accepts it.</p></section>}
      {adsAction.message}
      {ads && <AllAds products={ads.products} connected={ads.google_analytics} />}
      {customers.map((customer) => <Customer key={customer.id} customer={customer} analytics={ads?.products.filter((item) => item.customer_id === customer.id)} rates={rates} onReload={load} />)}
    </>
  )
}

export default function StaffPortal({ tab }) {
  if (tab === 'leads') return <CustomerLeads />
  return <><ProductWorkspace /><MarketIdeas /></>
}
