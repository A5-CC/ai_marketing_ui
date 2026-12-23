import { useEffect, useState } from 'react'
import { api, API_BASE_URL } from '../api'
import Dialog from '../Dialog'
import { shortDate } from '../money'
import LeadPriceCalculator from './LeadPriceCalculator'
import MarketIdeas from './MarketIdeas'
import ProductWorkspace from './ProductWorkspace'
import { useAction } from './useAction'

export const STAFF_TABS = [['products', 'Digital products'], ['leads', 'Customer leads']]

const FORM_STATUS = { draft: 'Draft', published: 'Live', unpublished: 'Taken down' }
const RESPONSE_STATUS = { received: 'Not checked yet', needs_review: 'Needs your review', match: 'Lead', no_match: 'Not a match', spam: 'Spam', duplicate: 'Duplicate', service_stopped: 'Service stopped' }
const LEAD_STATUS = { awaiting_charge: 'Waiting to be charged', payment_failed: 'Card declined', paid: 'Paid, email not sent', delivered: 'Paid and sent' }

// Customers type these addresses, so only a normal web address becomes a link.
function WebLink({ url }) {
  return /^https?:\/\//i.test(url || '') ? <a href={url} target="_blank" rel="noopener noreferrer">{url}</a> : url || 'Not given'
}

function SignupDetails({ details }) {
  const rows = [
    ['Address or city', details.location], ['Where they work', details.service_area],
    ['Website', <WebLink url={details.website_url} />], ['Product or service to advertise', <WebLink url={details.product_url} />],
    ['What they offer', details.description], ['What they cannot or do not do', details.limitations],
    ['Other emails that can reach us', details.extra_emails?.join(', ') || 'None'],
    ['Signed up', shortDate(details.created_at)], ['Last changed', shortDate(details.updated_at)]
  ]
  return (
    <>
      <h3>Sign-up details</h3>
      <dl className="signup-details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not given'}</dd></div>)}</dl>
    </>
  )
}

function Customer({ customer, rates, onReload }) {
  const [preview, setPreview] = useState('')
  const { busy, run, message } = useAction()
  const act = (work, done) => run(async () => { await work(); await onReload() }, done)
  const waiting = customer.responses.filter((item) => ['received', 'needs_review'].includes(item.data.status))

  return (
    <section className="card">
      <div className="record-head"><div><h2>{customer.business_name}</h2><p>{customer.email}{customer.service !== 'active' && ' · Service stopped'}</p></div>
        <button className="outline-button" type="button" disabled={busy} onClick={() => act(() => api.createForm(customer.id), 'New form created.')}>{busy ? 'Working…' : 'Create form with AI'}</button></div>
      {message}

      <SignupDetails details={customer.details} />
      <LeadPriceCalculator customer={customer} rates={rates} onReload={onReload} />

      <h3>Forms</h3>
      {!customer.forms.length && <p>No forms yet.</p>}
      {customer.forms.map((form) => {
        const live = form.data.status === 'published'
        return (
          <div className="record" key={form.id}>
            <div className="record-head"><strong>{form.data.design.heading}</strong><span>{FORM_STATUS[form.data.status]}</span></div>
            {live && <p className="breakable">Google ad link: {API_BASE_URL}/f/{form.id}</p>}
            <div className="button-row">
              <button className="link-button" type="button" disabled={busy} onClick={() => run(async () => setPreview((await api.previewForm(customer.id, form.id)).html))}>Preview</button>
              <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.publishForm(customer.id, form.id, !live))}>{live ? 'Take down' : 'Publish'}</button>
            </div>
          </div>
        )
      })}

      {waiting.length > 0 && <h3>Waiting for your review</h3>}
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

      <h3>Leads</h3>
      {!customer.leads.length && <p>No leads yet.</p>}
      {customer.leads.map((lead) => (
        <div className="record" key={lead.id}>
          <div className="record-head"><strong>{lead.data.contact.name}</strong><span>{LEAD_STATUS[lead.data.status]} · {shortDate(lead.created_at)}</span></div>
          <p>{lead.data.summary}</p>
          {lead.data.status !== 'delivered' && <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.deliverLead(customer.id, lead.id))}>{lead.data.status === 'paid' ? 'Send email again' : 'Try the charge again'}</button>}
        </div>
      ))}
      {preview && <Dialog title="Form preview" wide onClose={() => setPreview('')}><iframe className="form-preview" title="Form preview" sandbox="" srcDoc={preview} /></Dialog>}
    </section>
  )
}

function CustomerLeads() {
  const [customers, setCustomers] = useState(null)
  const { run, message } = useAction()
  const [rates, setRates] = useState(null)
  const load = async () => setCustomers(await api.customers())
  useEffect(() => { run(async () => { setRates(await api.leadMarketRates()); await load() }) }, [])

  if (!customers) return message || <p className="loading" role="status">Loading customers…</p>
  if (!customers.length) return <section className="card"><h2>No customers yet</h2><p>Businesses appear here once they sign up and verify their email.</p></section>
  return customers.map((customer) => <Customer key={customer.id} customer={customer} rates={rates} onReload={load} />)
}

export default function StaffPortal({ tab }) {
  if (tab === 'leads') return <CustomerLeads />
  return <><ProductWorkspace /><MarketIdeas /></>
}
