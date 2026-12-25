import { useState } from 'react'
import ProductCampaigns from './ProductCampaigns'
import Versions from './Versions'

export default function ProductSearchAds({ product, campaigns, channels, locked, act, onUse }) {
  const [at, setAt] = useState(0)
  const { search } = product
  if (!search) return <p>The Google ads are not made yet.</p>
  const ad = search.ads[at] || search.ads[0]
  return (
    <>
      <div className="preview-columns">
        <div>
          <figure className="search-preview" aria-label="The ad on Google">
            <small>Sponsored</small>
            <small>{new URL(product.sales_link).hostname} › Instant › Download</small>
            <strong>{ad.headlines.slice(0, 3).join(' | ')}</strong>
            <p>{ad.descriptions.slice(0, 2).join(' ')}</p>
          </figure>
          <div className="button-row spaced" role="group" aria-label="The ads">
            {search.ads.map((item, index) => <button key={item.number} type="button" className={index === at ? 'outline-button active' : 'outline-button'} aria-pressed={index === at} onClick={() => setAt(index)}>Ad {item.number}</button>)}
          </div>
          <Versions product={product} part="search" name="Google ads" busy={locked} onUse={onUse} />
          <p className="fine-print">Google mixes these lines and shows what works best.</p>
          <details><summary>All lines of this ad</summary><ul>{[...ad.headlines, ...ad.descriptions].map((line) => <li key={line}>{line}</li>)}</ul></details>
        </div>
        <div>
          <h3>Shown when people search for</h3>
          <p>{search.keywords.join(', ')}</p>
          {search.negative_keywords.length > 0 && <><h3>Not shown when they search for</h3><p>{search.negative_keywords.join(', ')}</p></>}
        </div>
      </div>
      <ProductCampaigns provider="google" product={product} campaigns={campaigns} channels={channels} busy={locked} act={act} />
    </>
  )
}
