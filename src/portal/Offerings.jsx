import { useState } from 'react'
import { api } from '../api'
import { OfferingFields } from '../BusinessFields'
import { money } from '../money'
import { offeringFrom } from '../onboarding'
import { useAction } from './useAction'

function priceLine({ agreed_cents: agreed, offered_cents: offered, currency }) {
  if (agreed) return `You pay ${money(agreed, currency)} per lead.`
  return offered ? `Your price is ${money(offered, currency)} per lead. Accept it above to start.` : 'We will send you a price per lead. Nothing is charged until you accept it.'
}

function OfferingForm({ start, onSave, onCancel }) {
  const [values, setValues] = useState(offeringFrom(start))
  const { busy, run, message } = useAction()
  return (
    <form className="signup-form" onSubmit={(event) => { event.preventDefault(); run(() => onSave(values)) }}>
      <OfferingFields values={values} onChange={(changes) => setValues({ ...values, ...changes })} />
      {message}
      <div className="button-row">
        <button className="solid-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button className="link-button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function Offerings({ account, onChange }) {
  const [editing, setEditing] = useState('')
  const update = (result) => { onChange({ ...account, ...result }); setEditing('') }
  const { offerings } = account
  return (
    <>
      {offerings.map((offering) => (
        <section className="card narrow" key={offering.id}>
          {editing === offering.id ? (
            <>
              <h2>Change {offering.name}</h2>
              <OfferingForm start={offering} onCancel={() => setEditing('')} onSave={async (values) => update(await api.saveOffering(offering.id, values))} />
            </>
          ) : (
            <>
              <div className="record-head"><h2>{offering.name}</h2><button className="outline-button" type="button" onClick={() => setEditing(offering.id)}>Change</button></div>
              <p>{priceLine(offering.price)}</p>
              <dl className="signup-details">
                <div><dt>What you offer</dt><dd>{offering.description}</dd></div>
                <div><dt>Where you work</dt><dd>{offering.service_area}</dd></div>
                <div><dt>Link</dt><dd>{offering.product_url}</dd></div>
                <div><dt>What you cannot or do not do</dt><dd>{offering.limitations || 'Not given'}</dd></div>
              </dl>
            </>
          )}
        </section>
      ))}
      <section className="card narrow">
        <h2>{offerings.length ? 'Add another product or service' : 'Add your first product or service'}</h2>
        {editing === 'new' ? (
          <OfferingForm start={{ place_id: offerings[0]?.place_id, location: offerings[0]?.location, service_reach: offerings[0]?.service_reach }}
            onCancel={() => setEditing('')} onSave={async (values) => update(await api.addOffering(values))} />
        ) : (
          <>
            <p>Each one gets its own form and its own price per lead. We send you the price first, and nothing is charged until you accept it.</p>
            <button className="solid-button" type="button" onClick={() => setEditing('new')}>Add a product or service</button>
          </>
        )}
      </section>
    </>
  )
}
