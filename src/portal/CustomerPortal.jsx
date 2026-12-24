import { useEffect, useState } from 'react'
import { api } from '../api'
import { BusinessFields, SignupFields } from '../BusinessFields'
import CardDialog, { cardEntryEnabled, StripeMark } from '../CardEntry'
import Dialog from '../Dialog'
import { money, shortDate } from '../money'
import { businessFrom, passwordError, readDraft, sameEmail, signupFrom } from '../onboarding'
import LeadRecord from './LeadRecord'
import Offerings from './Offerings'
import { storeCard } from './storeCard'
import { useAction } from './useAction'

export const CUSTOMER_TABS = [['leads', 'Leads'], ['offerings', 'Products and services'], ['business', 'Business details'], ['emails', 'Emails and password'], ['card', 'Card'], ['service', 'Service']]

const LEAD_STATUS = { payment_failed: 'Waiting for a working card', awaiting_charge: 'Being processed' }
const CHARGE_STATUS = { succeeded: 'Paid', failed: 'Not paid', pending: 'Processing' }
const PREFERENCES = [['product_updates', 'Product updates'], ['campaign_reports', 'Campaign reports'], ['lead_alerts', 'Lead reminders'], ['billing_updates', 'Billing updates']]

function PriceOffer({ offering, account, onChange }) {
  const { offered_cents: offered, agreed_cents: agreed, declined, currency } = offering.price
  const { busy, run, message } = useAction()
  if (!offered) return null
  return (
    <section className="card highlight" aria-label={`Price per lead for ${offering.name}`}>
      <h2>{offering.name}: {money(offered, currency)} per lead</h2>
      <p>{declined && 'You said no to this price. If you change your mind, you can still accept it. '}{agreed ? `You pay ${money(agreed, currency)} now, and that stays the same until you accept.` : 'We start finding you leads once you accept. Nothing is charged before then.'} After you accept, we charge your card this amount each time we send you a lead.</p>
      {!declined && <p>You can also reply yes or no to the email we sent you about it.</p>}
      {message}
      <button className="solid-button" type="button" disabled={busy} onClick={() => run(async () => onChange({ ...account, ...await api.acceptPrice(offering.id, offered) }))}>Accept {money(offered, currency)} per lead</button>
    </section>
  )
}

function Leads({ offerings }) {
  const [data, setData] = useState(null)
  const { run, message } = useAction()
  useEffect(() => { run(async () => setData(await api.leads())) }, [])

  if (!data) return message || <p className="loading" role="status">Loading your leads…</p>
  const { leads, charges } = data
  const chargeFor = Object.fromEntries(charges.items.map((item) => [item.lead_id, item]))
  const summaries = Object.fromEntries(leads.map((lead) => [lead.id, lead.contact?.name || lead.summary]))
  return (
    <>
      <section className="card">
        <h2>Your leads</h2>
        {!leads.length && <p>No leads yet. We will email you as soon as someone matches what you offer.</p>}
        {leads.map((lead) => <LeadRecord key={lead.id} {...lead} status={LEAD_STATUS[lead.status]} note={lead.offering} charge={chargeFor[lead.id]} />)}
      </section>
      <section className="card">
        <h2>Charges</h2>
        {offerings.filter(({ price }) => price.agreed_cents).map(({ id, name, price }) => <p key={id}>{name}: you pay {money(price.agreed_cents, price.currency)} per lead.</p>)}
        <p className="total"><span>Total charged</span><strong>{money(charges.total_cents, charges.currency)}</strong></p>
        {charges.items.length > 0 && (
          <div className="table-scroll"><table className="records">
            <thead><tr><th>Date</th><th>Lead</th><th>Status</th><th>Amount</th></tr></thead>
            <tbody>{charges.items.map((item) => <tr key={item.lead_id}><td>{shortDate(item.date)}</td><td>{summaries[item.lead_id] || 'Lead'}</td><td>{CHARGE_STATUS[item.status]}{item.reason ? `: ${item.reason}` : ''}</td><td>{money(item.amount_cents, item.currency)}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </>
  )
}

function CompleteSignup({ account, onChange }) {
  // Sign-up details that could not be saved are still in this browser, so nobody has to type them twice.
  const [values, setValues] = useState(() => {
    const draft = readDraft()
    return sameEmail(draft?.email, account.email) ? draft : {}
  })
  const { busy, run, message } = useAction()
  return (
    <section className="card narrow">
      <h2>Complete your business details</h2>
      <form className="signup-form" onSubmit={(event) => { event.preventDefault(); run(async () => onChange({ ...account, ...await api.finishSignup(signupFrom(values)) })) }}>
        <SignupFields values={values} onChange={(changes) => setValues({ ...values, ...changes })} />
        {message}
        <button className="solid-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
      </form>
    </section>
  )
}

function Business({ account, onChange }) {
  const [values, setValues] = useState(businessFrom(account.profile))
  const { busy, run, message } = useAction()
  return (
    <section className="card narrow">
      <h2>Business details</h2>
      <form className="signup-form" onSubmit={(event) => { event.preventDefault(); run(async () => onChange({ ...account, profile: await api.saveProfile(values) }), 'Your details are saved.') }}>
        <BusinessFields values={values} onChange={(changes) => setValues({ ...values, ...changes })} />
        {message}
        <button className="solid-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
      </form>
    </section>
  )
}

function ExtraEmails({ account, onChange }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [waiting, setWaiting] = useState('')
  const { busy, run, message } = useAction()
  const update = (profile) => onChange({ ...account, profile })

  return (
    <section className="card">
      <h2>Emails that can reach us</h2>
      <p>We only answer messages sent from these addresses.</p>
      <ul className="plain-list">
        <li><span>{account.profile.email}</span><small>Login email</small></li>
        {account.profile.extra_emails.map((item) => (
          <li key={item}><span>{item}</span><button type="button" className="link-button" disabled={busy} onClick={() => run(async () => update(await api.removeExtraEmail(item)), 'Email removed.')}>Remove</button></li>
        ))}
      </ul>
      {waiting ? (
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); run(async () => { update(await api.confirmExtraEmail(waiting, code)); setWaiting(''); setEmail(''); setCode('') }, 'Email added.') }}>
          <label>Code sent to {waiting}<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value)} /></label>
          <button className="solid-button" type="submit" disabled={busy}>Confirm</button>
          <button className="link-button" type="button" onClick={() => { setWaiting(''); setCode('') }}>Cancel</button>
        </form>
      ) : (
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); run(async () => { await api.requestExtraEmail(email); setWaiting(email) }) }}>
          <label>Add another email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <button className="outline-button" type="submit" disabled={busy}>Send code</button>
        </form>
      )}
      {message}
    </section>
  )
}

function LoginEmail({ account, onLogOut }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [waiting, setWaiting] = useState(false)
  const { busy, run, message } = useAction()

  return (
    <section className="card">
      <h2>Change login email</h2>
      <p>You log in as {account.email}. After changing it, you will log in again with the new email.</p>
      {waiting ? (
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); run(async () => { await api.confirmLoginEmail(code); onLogOut() }) }}>
          <label>Code sent to {email}<input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(event) => setCode(event.target.value)} /></label>
          <button className="solid-button" type="submit" disabled={busy}>Confirm</button>
          <button className="link-button" type="button" onClick={() => { setWaiting(false); setCode('') }}>Cancel</button>
        </form>
      ) : (
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); run(async () => { await api.changeLoginEmail(email); setWaiting(true) }) }}>
          <label>New login email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <button className="outline-button" type="submit" disabled={busy}>Send code</button>
        </form>
      )}
      {message}
    </section>
  )
}

function Password() {
  const [values, setValues] = useState({ current: '', next: '', confirm: '' })
  const { busy, run, message } = useAction()
  const field = (key, label, autoComplete) => <label>{label}<input type="password" autoComplete={autoComplete} required value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} /></label>

  function submit(event) {
    event.preventDefault()
    run(async () => {
      const problem = passwordError(values.next, values.confirm)
      if (problem) throw new Error(problem)
      await api.changePassword(values.current, values.next)
      setValues({ current: '', next: '', confirm: '' })
    }, 'Your password is changed.')
  }

  return (
    <section className="card">
      <h2>Change password</h2>
      <form className="signup-form" onSubmit={submit}>
        {field('current', 'Current password', 'current-password')}
        {field('next', 'New password', 'new-password')}
        {field('confirm', 'Confirm new password', 'new-password')}
        {message}
        <button className="solid-button" type="submit" disabled={busy}>Change password</button>
      </form>
    </section>
  )
}

function Preferences({ account, onChange }) {
  const [values, setValues] = useState(account.preferences)
  const { busy, run, message } = useAction()
  return (
    <section className="card">
      <h2>What we email you about</h2>
      <p>We always email you new leads and problems with your card.</p>
      {PREFERENCES.map(([key, label]) => <label className="preference-row" key={key}><input type="checkbox" checked={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.checked })} /> {label}</label>)}
      {message}
      <button className="outline-button" type="button" disabled={busy} onClick={() => run(async () => onChange({ ...account, preferences: await api.savePreferences(values) }), 'Your choices are saved.')}>Save choices</button>
    </section>
  )
}

function Card({ account }) {
  const [card, setCard] = useState(undefined)
  const [open, setOpen] = useState(false)
  const { run, message } = useAction()
  useEffect(() => { run(async () => setCard((await api.card()).card)) }, [])

  return (
    <section className="card narrow">
      <h2>Your card</h2>
      {card ? <p><strong className="card-brand">{card.brand}</strong> ending in {card.last4}, expires {String(card.exp_month).padStart(2, '0')}/{card.exp_year}</p> : card === null && <p>There is no card on your account. Add one so we can send you leads.</p>}
      {card === undefined && !message && <p className="loading" role="status">Loading your card…</p>}
      {message}
      {cardEntryEnabled ? <button className="outline-button" type="button" onClick={() => setOpen(true)}>{card ? 'Change card' : 'Add card'}</button> : <p>Card entry is not available yet.</p>}
      <StripeMark />
      {open && <CardDialog submitLabel="Save card" billingDetails={{ name: account.profile.business_name, email: account.email }} onClose={() => setOpen(false)}
        onCard={async (added) => { setCard(await storeCard(added.id)); setOpen(false) }} />}
    </section>
  )
}

function AreYouSure({ title, yes, no, busy, onYes, onClose, children }) {
  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      <div className="button-row">
        <button className="solid-button" type="button" onClick={onClose}>{no}</button>
        <button className="outline-button" type="button" disabled={busy} onClick={onYes}>{yes}</button>
      </div>
    </Dialog>
  )
}

function CloseAccount({ onClose, onLogOut }) {
  const [sure, setSure] = useState(false)
  const [typed, setTyped] = useState('')
  const { busy, run, message } = useAction()

  function submit(event) {
    event.preventDefault()
    run(async () => {
      await api.closeAccount()
      try { await api.deleteLogin() } catch { throw new Error('Your data and card are deleted, but your login could not be removed. Please try again.') }
      onLogOut('signup')
    })
  }

  if (!sure) {
    return (
      <AreYouSure title="Are you sure you want to close your account?" yes="Yes, continue" no="No, keep my account" onYes={() => setSure(true)} onClose={onClose}>
        <p>Your data, your leads and your saved card will be deleted, and we cannot bring them back. If you only want a break, you can stop your service instead.</p>
      </AreYouSure>
    )
  }
  return (
    <Dialog title="Close your account" onClose={onClose}>
      <p>This permanently deletes your business details, leads, emails, charge history and saved card. It cannot be undone.</p>
      <p>Stripe keeps its own record of payments you already made.</p>
      <form className="signup-form" onSubmit={submit}>
        <label>Type DELETE to confirm<input value={typed} autoComplete="off" onChange={(event) => setTyped(event.target.value)} /></label>
        {message}
        <button className="solid-button wide" type="submit" disabled={busy || typed !== 'DELETE'}>{busy ? 'Deleting…' : 'Delete everything'}</button>
      </form>
    </Dialog>
  )
}

function Service({ account, onChange, onLogOut }) {
  const [closing, setClosing] = useState(false)
  const [stopping, setStopping] = useState(false)
  const { busy, run, message } = useAction()
  const active = account.service === 'active'
  const change = () => run(async () => { onChange({ ...account, service: (await (active ? api.discontinue() : api.resume())).service }); setStopping(false) })

  return (
    <>
      <section className="card narrow">
        <h2>{active ? 'Your service is on' : 'Your service is stopped'}</h2>
        <p>{active ? 'Stopping it closes your lead forms, so there are no new leads and no new charges. Your account and history stay here.' : 'You are not receiving leads or being charged. You can start again whenever you like.'}</p>
        {!stopping && message}
        <button className="outline-button" type="button" disabled={busy} onClick={active ? () => setStopping(true) : change}>{active ? 'Stop service' : 'Start service again'}</button>
      </section>
      <section className="card narrow">
        <h2>Close account</h2>
        <p>Delete your account, your data and your saved card.</p>
        <button className="outline-button" type="button" onClick={() => setClosing(true)}>Close account</button>
      </section>
      {stopping && (
        <AreYouSure title="Are you sure you want to stop your service?" yes={busy ? 'Stopping…' : 'Yes, stop my service'} no="No, keep it on" busy={busy} onYes={change} onClose={() => setStopping(false)}>
          <p>Your lead forms will close, and you will not get new leads until you start the service again. Your account and history stay here.</p>
          {message}
        </AreYouSure>
      )}
      {closing && <CloseAccount onClose={() => setClosing(false)} onLogOut={onLogOut} />}
    </>
  )
}

function Tab({ tab, account, onChange, onLogOut }) {
  if (!account.profile) return <CompleteSignup account={account} onChange={onChange} />
  if (tab === 'offerings') return <Offerings account={account} onChange={onChange} />
  if (tab === 'business') return <Business account={account} onChange={onChange} />
  if (tab === 'card') return <Card account={account} />
  if (tab === 'service') return <Service account={account} onChange={onChange} onLogOut={onLogOut} />
  if (tab === 'emails') {
    return <div className="two-columns"><ExtraEmails account={account} onChange={onChange} /><LoginEmail account={account} onLogOut={onLogOut} /><Password /><Preferences account={account} onChange={onChange} /></div>
  }
  return <Leads offerings={account.offerings} />
}

export default function CustomerPortal(props) {
  return (
    <>
      {props.account.offerings.map((offering) => <PriceOffer key={offering.id} offering={offering} account={props.account} onChange={props.onChange} />)}
      <Tab {...props} />
    </>
  )
}
