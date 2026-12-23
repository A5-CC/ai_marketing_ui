import { useEffect, useState } from 'react'
import { api } from '../api'
import { dollars, money, toCents } from '../money'
import { useAction } from './useAction'

const STATUS = { draft: 'Draft', launch_requested: 'Launch requested', stopped: 'Stopped' }

function SalesSettings({ product, spent, onSaved }) {
  const [price, setPrice] = useState(dollars(product.price_cents))
  const [limit, setLimit] = useState(dollars(product.ad_spend_limit_cents))
  const { busy, run, message } = useAction()
  const sales = toCents(price) > 0 && toCents(limit) > 0 ? Math.ceil(toCents(limit) / toCents(price)) : 0

  function save(event) {
    event.preventDefault()
    run(async () => onSaved(await api.saveProductSales(product.id, { price_cents: toCents(price), ad_spend_limit_cents: toCents(limit) })), 'Price and ad limit saved.')
  }

  return (
    <form className="field-grid" onSubmit={save}>
      <label>Sale price (USD)<input type="number" min="1" step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label>Ad spend limit (USD)<input type="number" min="0" step="0.01" required value={limit} onChange={(event) => setLimit(event.target.value)} /></label>
      <p className="fine-print">
        {product.ad_spend_limit_cents ? `Ads have spent ${money(spent)} of ${money(product.ad_spend_limit_cents)}.` : 'Ads cannot launch until you save a limit. It covers all of this product’s campaigns together.'}
        {sales > 0 && ` You would need to sell ${sales} to earn back the full limit.`}
      </p>
      {message}
      <button className="outline-button" type="submit" disabled={busy}>Save price and limit</button>
    </form>
  )
}

function AdDraft({ product, onCreated }) {
  const [headline, setHeadline] = useState(product.title.slice(0, 100))
  const [text, setText] = useState('')
  const [budget, setBudget] = useState('')
  const { busy, run, message } = useAction()

  function save(event) {
    event.preventDefault()
    run(async () => onCreated(await api.createAdminCampaign(product.id, { headline, primary_text: text, daily_budget_cents: toCents(budget) })), 'Draft saved.')
  }

  return (
    <form className="field-grid" onSubmit={save}>
      <label>Headline<input required minLength={3} maxLength={100} value={headline} onChange={(event) => setHeadline(event.target.value)} /></label>
      <label>Daily budget (USD)<input type="number" min="1" step="0.01" required value={budget} onChange={(event) => setBudget(event.target.value)} /></label>
      <label className="full">Ad text<textarea required minLength={3} maxLength={2000} rows={4} value={text} onChange={(event) => setText(event.target.value)} /></label>
      {message}
      <button className="outline-button" type="submit" disabled={busy}>Save ad draft</button>
    </form>
  )
}

export default function ProductWorkspace() {
  const [products, setProducts] = useState(null)
  const [campaigns, setCampaigns] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const { busy, run, message } = useAction()
  const selected = products?.find((item) => item.id === selectedId) || products?.[0]
  const replace = (updated) => (current) => current.map((item) => item.id === updated.id ? updated : item)
  const spentOn = (productId) => campaigns.filter((item) => item.product_id === productId).reduce((total, item) => total + (item.spend_cents || 0), 0)

  useEffect(() => {
    run(async () => {
      // Load independently so a campaign storage failure never hides the products.
      const [productResult, campaignResult] = await Promise.allSettled([api.adminProducts(), api.adminCampaigns()])
      if (productResult.status === 'fulfilled') setProducts(productResult.value)
      if (campaignResult.status === 'fulfilled') setCampaigns(campaignResult.value)
      const failure = [productResult, campaignResult].find((item) => item.status === 'rejected')
      if (failure) throw failure.reason
    })
  }, [])

  return (
    <>
      <section className="card">
        <h2>Digital products</h2>
        <p className="fine-print">These starter products and their opportunity scores are sample data, not live market research.</p>
        {message}
        {!products && !message && <p className="loading" role="status">Loading products…</p>}
        {products && (
          <div className="admin-marketing-grid">
            <div className="admin-product-list">
              {products.map((product) => (
                <button type="button" key={product.id} aria-pressed={selected?.id === product.id} className={selected?.id === product.id ? 'admin-product selected' : 'admin-product'} onClick={() => setSelectedId(product.id)}>
                  <strong>{product.title}</strong>
                  <span>{product.category} · Opportunity {product.opportunity_score}{product.price_cents ? ` · ${money(product.price_cents)}` : ''}</span>
                </button>
              ))}
              {!products.length && <p>No products yet.</p>}
            </div>
            {selected && (
              <div key={selected.id}>
                <h3>{selected.title}</h3>
                <p>{selected.problem}</p>
                <h3>Price and ad limit</h3>
                <SalesSettings product={selected} spent={spentOn(selected.id)} onSaved={(updated) => setProducts(replace(updated))} />
                <h3>Facebook and Instagram ad</h3>
                <AdDraft product={selected} onCreated={(created) => setCampaigns((current) => [created, ...current])} />
              </div>
            )}
          </div>
        )}
      </section>
      <section className="card">
        <h2>Campaigns</h2>
        {!campaigns.length && <p>No campaigns yet.</p>}
        {campaigns.map((campaign) => (
          <div className="record" key={campaign.id}>
            <div className="record-head"><strong>{campaign.headline}</strong><span>{STATUS[campaign.status] || campaign.status}</span></div>
            <p>{products?.find((item) => item.id === campaign.product_id)?.title} · {money(campaign.daily_budget_cents)} a day · Spent {money(campaign.spend_cents)} · {campaign.impressions || 0} views · {campaign.clicks || 0} clicks</p>
            <div className="button-row">
              {campaign.status === 'draft' && <button className="outline-button" type="button" disabled={busy} onClick={() => run(async () => { const updated = await api.launchAdminCampaign(campaign.id); setCampaigns(replace(updated)) })}>Launch</button>}
              {campaign.status !== 'stopped' && <button className="link-button" type="button" disabled={busy} onClick={() => run(async () => { const updated = await api.stopAdminCampaign(campaign.id); setCampaigns(replace(updated)) })}>Stop</button>}
            </div>
          </div>
        ))}
      </section>
    </>
  )
}
