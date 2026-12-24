import { useState } from 'react'
import { api } from '../api'
import { count, money, toCents } from '../money'
import Choice from './Choice'
import ProductPicture, { saveFile } from './ProductPicture'
import Versions from './Versions'

const LOOKS = [['facebook', 'Facebook'], ['instagram', 'Instagram']]
const ICONS = {
  Like: 'M7 10v10H4V10zm0 0 4-7.5a2 2 0 0 1 3.4 1.9L13.5 9H19a2 2 0 0 1 2 2.4l-1.3 7A2 2 0 0 1 17.7 20H7',
  Comment: 'M21 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-4.9A8.5 8.5 0 1 1 21 12z',
  Share: 'm14 5 7 7-7 7v-4c-5.5 0-8.7 1.5-11 5 .6-6.5 4.5-10.5 11-11z',
  Heart: 'M12 20.5S3 15.4 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 6.2-9 11.3-9 11.3z',
  Send: 'M21.5 3 2.5 10l7.5 3.5L13.5 21zM10 13.5 21.5 3',
  Save: 'M6 3h12v18l-6-5-6 5z'
}
const CAMPAIGN = { draft: 'Not started', launch_requested: 'Starting', stopped: 'Stopped' }

function Icon({ name }) {
  return <svg className="ad-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
}

function AdPreview({ product, look }) {
  const [open, setOpen] = useState(false)
  const { ad } = product
  const facebook = look === 'facebook'
  const words = (
    <div className="ad-words">
      <p className={open ? undefined : 'short'}>{!facebook && <strong>yourpage </strong>}{ad.primary_text}</p>
      <button type="button" onClick={() => setOpen(!open)}>{open ? 'See less' : 'See more'}</button>
    </div>
  )
  return (
    <figure className={`ad-preview ${look}`} aria-label={`The ad on ${facebook ? 'Facebook' : 'Instagram'}`}>
      <div className="ad-page"><span className="ad-face" /><div><strong>{facebook ? 'Your page' : 'yourpage'}</strong><small>Sponsored</small></div><span aria-hidden="true">···</span></div>
      {facebook && words}
      <ProductPicture product={product} name="picture" alt={product.picture?.description || 'The ad’s picture'} />
      <div className="ad-link">
        <div>{facebook && <><small>{new URL(product.sales_link).hostname.replace(/^www\./, '')}</small><strong>{ad.headline}</strong><small>{ad.description}</small></>}</div>
        <span className="ad-button">{ad.call_to_action}</span>
      </div>
      <div className="ad-actions">
        {facebook ? ['Like', 'Comment', 'Share'].map((name) => <span key={name}><Icon name={name} />{name}</span>) : <><Icon name="Heart" /><Icon name="Comment" /><Icon name="Send" /><Icon name="Save" /></>}
      </div>
      {!facebook && words}
    </figure>
  )
}

function Campaigns({ product, campaigns, connected, busy, act }) {
  const [daily, setDaily] = useState('')
  const own = campaigns.filter((item) => item.product_id === product.id)
  const create = (event) => { event.preventDefault(); act(() => api.createCampaign(product.id, toCents(daily)), 'Saved. Nothing is spent until you start it.') }
  const start = (item) => { if (window.confirm(`Start this ad? It spends real money: about ${money(item.daily_budget_cents)} a day.`)) act(() => api.launchCampaign(item.id)) }
  return (
    <>
      <h3>Run it on Facebook and Instagram</h3>
      {!connected && <p>Meta Ads is not connected yet, so ads cannot be started from here. Until then, download the picture and copy the text to use them yourself.</p>}
      {connected && (
        <form className="inline-form" onSubmit={create}>
          <label>Budget per day (USD)<input type="number" min="1" step="0.01" required value={daily} onChange={(event) => setDaily(event.target.value)} /></label>
          <button className="outline-button" type="submit" disabled={busy}>Prepare this ad</button>
        </form>
      )}
      {own.map((item) => (
        <div className="record" key={item.id}>
          <div className="record-head"><strong>{item.headline}</strong><span>{CAMPAIGN[item.status] || item.status}</span></div>
          <p>{money(item.daily_budget_cents)} a day · Spent {money(item.spend_cents)} · {count(item.impressions || 0, 'time')} shown · {count(item.clicks || 0, 'click')}</p>
          <div className="button-row">
            {connected && item.status === 'draft' && <button className="outline-button" type="button" disabled={busy} onClick={() => start(item)}>Start</button>}
            {item.status !== 'stopped' && <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.stopCampaign(item.id), 'Stopped.')}>Stop</button>}
          </div>
        </div>
      ))}
    </>
  )
}

export default function ProductAd({ product, campaigns, connected, busy, locked, run, act, onUse }) {
  const [look, setLook] = useState('facebook')
  const { ad } = product
  if (!ad || !product.versions.picture) return <p>The ad is not made yet.</p>
  const words = `${ad.primary_text}\n\nHeadline: ${ad.headline}\nDescription: ${ad.description}\nButton: ${ad.call_to_action}\nLink: ${product.sales_link}`
  return (
    <>
      <div className="preview-columns">
        <div><AdPreview product={product} look={look} /></div>
        <div>
          <Choice label="Where the ad is shown" options={LOOKS} value={look} onChange={setLook} />
          <div className="button-row spaced">
            <button className="outline-button" type="button" disabled={busy} onClick={() => run(() => saveFile(product.id, `pictures/picture.png?picture=${product.versions.picture}`, `${product.title} ad.png`))}>Download the picture</button>
            <button className="outline-button" type="button" disabled={busy} onClick={() => run(() => navigator.clipboard.writeText(words), 'The ad’s text is copied.')}>Copy the text</button>
          </div>
          <Versions product={product} part="picture" name="Picture" busy={locked} onUse={onUse} />
          <Versions product={product} part="ad" name="Text" busy={locked} onUse={onUse} />
          <h3>Who should see it</h3>
          <p>Ages {ad.audience.age_min} to {ad.audience.age_max}. Interests: {ad.audience.interests.join(', ')}.</p>
          <p>{ad.audience.note}</p>
          <h3>Where to sell it</h3>
          <p>{ad.where_to_sell}</p>
        </div>
      </div>
      <Campaigns product={product} campaigns={campaigns} connected={connected} busy={busy} act={act} />
    </>
  )
}
