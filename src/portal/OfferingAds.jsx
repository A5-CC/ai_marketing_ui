import { useState } from 'react'
import { api } from '../api'
import Dialog from '../Dialog'
import { count, dollars, money, toCents } from '../money'
import GoogleCampaign, { adState } from './GoogleCampaign'
import WebLink from './WebLink'

const FORM_STATUS = { draft: 'Not live yet', published: 'Live', unpublished: 'Taken down' }

// The one form of a product or service. Its link never changes, so the ads can always point to it.
export function OfferingForm({ customer, offering, busy, run, act }) {
  const [preview, setPreview] = useState('')
  const { form } = offering
  const live = form?.data.status === 'published'
  const waiting = live && form.data.version > form.data.live_version
  const publish = (on) => act(() => api.publishForm(customer.id, form.id, on), on ? 'The form is live.' : 'The form is taken down.')
  return (
    <>
      <div className="record-head"><h4>Form</h4>{form && <span>{FORM_STATUS[form.data.status]}</span>}</div>
      {!form && <p>No form yet. The AI makes one about a minute after they fill in these details. Refresh to check, or make one now.</p>}
      {form && (
        <>
          <p>{form.data.heading}</p>
          {waiting && <p><strong>A new version is waiting for you.</strong> People still see the old one until you publish it.</p>}
          {live && <p className="breakable">Form link: <WebLink url={offering.form_link} /></p>}
          <div className="button-row">
            <button className="link-button" type="button" disabled={busy} onClick={() => run(async () => setPreview((await api.previewForm(customer.id, form.id)).html))}>Preview</button>
            {(!live || waiting) && <button className="link-button" type="button" disabled={busy} onClick={() => publish(true)}>{waiting ? 'Publish new version' : 'Publish'}</button>}
            {live && <button className="link-button" type="button" disabled={busy} onClick={() => publish(false)}>Take down</button>}
          </div>
        </>
      )}
      <button className="outline-button spaced" type="button" disabled={busy} onClick={() => act(() => api.createForm(customer.id, offering.id), 'New version made.')}>
        {busy ? 'Working…' : form ? 'Make a new version with AI' : 'Make the form with AI'}
      </button>
      {preview && <Dialog title="Form preview" wide onClose={() => setPreview('')}><iframe className="form-preview" title="Form preview" sandbox="" srcDoc={preview} /></Dialog>}
    </>
  )
}

// A form that is not live only shows "This form is closed", so its link cannot be clicked yet.
function AdLink({ url, live }) {
  return live ? <WebLink url={url} /> : `${url} (works once the form is live)`
}

export function OfferingAds({ customer, offering, busy, act }) {
  const { ads, form, google } = offering
  // Once the ads change here, the ones on Google are different ads.
  const onGoogle = (number) => !google?.outdated && google?.ads.find((ad) => ad.number === number)
  return (
    <>
      <div className="record-head"><h4>Google ads</h4><span>Shown in: {offering.ad_area.name}</span></div>
      {!ads && <p>No ads yet. The AI writes them right after the form.</p>}
      {ads && (
        <div className="ad-list">
          {ads.data.ads.map((ad) => (
            <div className="ad-text" key={ad.number}>
              <span className="fine-print">Ad {ad.number}{onGoogle(ad.number) && <> · {adState(onGoogle(ad.number))} · <a href={google.link} target="_blank" rel="noopener noreferrer">View ad {ad.number} in Google Ads</a></>}</span>
              <strong>{ad.headlines.slice(0, 3).join(' | ')}</strong>
              <p>{ad.descriptions.slice(0, 2).join(' ')}</p>
              <details><summary>All lines and the link</summary>
                <ul>{[...ad.headlines, ...ad.descriptions].map((line) => <li key={line}>{line}</li>)}</ul>
                <p className="breakable">This ad opens: {form ? <AdLink url={`${offering.form_link}?ad=${ad.number}`} live={form.data.status === 'published'} /> : 'The link appears once there is a form.'}</p>
              </details>
            </div>
          ))}
        </div>
      )}
      {ads && <details className="spaced"><summary>Search words</summary><p>{ads.data.keywords.join(', ')}</p><p className="fine-print">Not shown for: {ads.data.negative_keywords.join(', ') || 'nothing yet'}</p></details>}
      <button className="outline-button spaced" type="button" disabled={busy} onClick={() => act(() => api.writeAds(customer.id, offering.id), 'New ads written.')}>{busy ? 'Working…' : 'Write new ads with AI'}</button>

      <h4>Before the ads can start</h4>
      <ul className="steps">
        {offering.launch_steps.map(({ step, done }) => <li key={step} className={done ? 'done' : undefined}><span aria-hidden="true">{done ? '✓' : '○'}</span>{step}<small>{done ? 'Done' : 'To do'}</small></li>)}
      </ul>
      <GoogleCampaign customer={customer} offering={offering} busy={busy} act={act} />
    </>
  )
}

export function AdResults({ customer, offering, busy, act }) {
  const { ad_spend_cents: spent, impressions, clicks } = offering.results
  const [values, setValues] = useState({ spent: dollars(spent), impressions: String(impressions), clicks: String(clicks) })
  const field = (key) => ({ value: values[key], required: true, min: 0, type: 'number', onChange: (event) => setValues({ ...values, [key]: event.target.value }) })
  const leads = offering.lead_count

  function save(event) {
    event.preventDefault()
    act(() => api.saveAdResults(customer.id, offering.id, { ad_spend_cents: toCents(values.spent), impressions: Number(values.impressions), clicks: Number(values.clicks) }), 'Totals saved.')
  }

  return (
    <>
      <h4>Spent on ads</h4>
      <p><strong>{money(spent)}</strong> · {count(impressions, 'time')} shown · {count(clicks, 'click')} · {count(leads, 'lead')}{leads > 0 && spent > 0 && <> · {money(spent / leads)} per lead</>}</p>
      {offering.google ? <p className="fine-print">These totals come from Google Ads every half hour.</p> : <details className="calculator">
        <summary>Update the totals from Google Ads</summary>
        <form className="field-grid" onSubmit={save}>
          <label>Spent so far (USD)<input step="0.01" {...field('spent')} /></label>
          <label>Times shown<input step="1" {...field('impressions')} /></label>
          <label>Clicks<input step="1" {...field('clicks')} /></label>
          <button className="outline-button" type="submit" disabled={busy}>Save totals</button>
          <p className="fine-print">Type the totals Google Ads shows for this product or service, not the change since last time. This fills in by itself once the ads are on Google.</p>
        </form>
      </details>}
    </>
  )
}
