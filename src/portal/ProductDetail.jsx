import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import Dialog from '../Dialog'
import { count, dollars, money, toCents } from '../money'
import Choice from './Choice'
import Earnings from './Earnings'
import ProductAd from './ProductAd'
import ProductSearchAds from './ProductSearchAds'
import ProductPicture, { saveFile } from './ProductPicture'
import { useAction } from './useAction'
import Versions from './Versions'
import WebLink from './WebLink'

export const PARTS = { content: 'the product', page: 'the sales page', search: 'the Google ads', ad: 'the Meta ad' }
const TABS = [['content', 'Product'], ['page', 'Sales page'], ['search', 'Google ads'], ['ad', 'Meta ads'], ['sale', 'Price and sale'], ['earnings', 'Earnings']]
const SCREENS = [['phone', 'On a phone'], ['computer', 'On a computer']]

export function productStatus({ working, problem, live, unpublished_changes: changes, ready }) {
  if (working) return `${working}…`
  if (problem) return ready ? 'Needs another try' : 'Not finished'
  if (live) return changes ? 'On sale, changes waiting' : 'On sale'
  return ready ? 'Not on sale' : 'Not finished'
}

function fileSize(bytes) {
  return bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`
}

function Inside({ product, busy, locked, run, onUse }) {
  const [page, setPage] = useState('')
  const { files, outline, versions } = product
  if (!files || !versions.cover) return <p>{versions.content ? 'The files are not put together yet.' : 'Nothing is made yet.'}</p>
  const pages = Array.from({ length: files.pictures }, (_, at) => `page-${at + 1}`)
  return (
    <>
      <div className="preview-columns cover-columns">
        <button type="button" className="page-button" aria-label="Look at the cover" onClick={() => setPage('cover')}><ProductPicture product={product} name="cover" alt={`Cover of ${product.title}`} /></button>
        <div>
          <p>{outline?.subtitle}</p>
          <p className="fine-print">{files.form} · {fileSize(files.bytes)}</p>
          <div className="button-row spaced"><button className="solid-button" type="button" disabled={busy} onClick={() => run(() => saveFile(product.id, 'download', files.name))}>Download the product</button></div>
          <Versions product={product} part="content" name="Product" busy={locked} onUse={onUse} />
          <Versions product={product} part="cover" name="Cover" busy={locked} onUse={onUse} />
          {outline?.sections.length > 0 && <><h3>In the PDF</h3><ol className="outline">{outline.sections.map((title) => <li key={title}>{title}</li>)}</ol></>}
          {outline?.sheets.length > 0 && <><h3>In the workbook</h3><ol className="outline">{outline.sheets.map((title) => <li key={title}>{title}</li>)}</ol></>}
        </div>
      </div>
      <h3>Look inside</h3>
      <div className="page-strip">
        {pages.map((name, at) => <button type="button" className="page-button" key={name} aria-label={`Look at page picture ${at + 1}`} onClick={() => setPage(name)}><ProductPicture product={product} name={name} alt={`Inside ${product.title}, picture ${at + 1}`} /></button>)}
      </div>
      {page && <Dialog title={product.title} wide onClose={() => setPage('')}><ProductPicture product={product} name={page} alt="A larger look" /></Dialog>}
    </>
  )
}

// Shows a page as wide as a real screen, made smaller to fit here.
function Screen({ html, width, height }) {
  const box = useRef(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (box.current?.clientWidth || width) / width))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [width])
  return (
    <div className="screen" ref={box} style={{ height: height * scale }}>
      <iframe title="The sales page" sandbox="" srcDoc={html} style={{ width, height, transform: `scale(${scale})` }} />
    </div>
  )
}

function SalesPage({ product, locked, onUse }) {
  const [screen, setScreen] = useState('phone')
  const [html, setHtml] = useState('')
  const { busy, run, message } = useAction()
  const ready = product.files && product.versions.page
  const shown = JSON.stringify([product.id, product.versions, product.price_cents])
  useEffect(() => { if (ready) run(async () => setHtml((await api.productPage(product.id)).html)) }, [shown, Boolean(ready)])
  if (!ready) return <p>The sales page is not made yet.</p>
  const phone = screen === 'phone'
  return (
    <div className={phone ? 'preview-columns' : 'preview-stack'}>
      <div>{html ? <Screen key={screen} html={html} width={phone ? 390 : 1280} height={phone ? 760 : 900} /> : busy && <p className="loading" role="status">Loading the page…</p>}</div>
      <div>
        <Choice label="Size of the screen" options={SCREENS} value={screen} onChange={setScreen} />
        {message}
        <Versions product={product} part="page" name="Sales page" busy={locked} onUse={onUse} />
        <h3>Its address</h3>
        <p className="breakable">{product.live ? <WebLink url={product.sales_link} /> : `${product.sales_link} (opens once it is on sale)`}</p>
        <p className="fine-print">The ad leads here. People pay by card and download the product right away. The link also goes to their email.</p>
        {product.unpublished_changes && <p><strong>Buyers still see the version from before your changes.</strong> Put the new version on sale under Price and sale.</p>}
      </div>
    </div>
  )
}

function Sale({ product, spent, connected, busy, locked, act }) {
  const [price, setPrice] = useState(dollars(product.price_cents ?? product.suggested_price_cents))
  const [limit, setLimit] = useState(dollars(product.ad_spend_limit_cents || null))
  const kept = product.kept_per_sale_cents
  const steps = [
    ['Everything is made', product.ready && !product.working],
    ['The safety check is passed', product.check?.passed],
    ['The price is saved', product.price_cents > 0]
  ]
  const ready = steps.every(([, done]) => done)

  function save(event) {
    event.preventDefault()
    act(() => api.saveProductSales(product.id, { price_cents: toCents(price), ad_spend_limit_cents: toCents(limit) }), 'Price and ad limit saved.')
  }
  function publish() {
    if (window.confirm(`Put “${product.title}” on sale for ${money(product.price_cents)}? Anyone with the link can then buy it, and their card is really charged.`)) act(() => api.publishProduct(product.id), 'It is on sale.')
  }
  function unpublish() {
    if (window.confirm(`Take “${product.title}” off sale? The page closes and its ads stop at once. People who have paid can still download it.`)) act(() => api.unpublishProduct(product.id), 'It is off sale.')
  }

  return (
    <div className="two-columns">
      <div>
        <h3>Price and ad limit</h3>
        <form className="field-grid" onSubmit={save}>
          <label>Sale price (USD)<input type="number" min="1" step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></label>
          <label>Most to spend on ads (USD)<input type="number" min="0" step="0.01" value={limit} onChange={(event) => setLimit(event.target.value)} /></label>
          {product.suggested_price_cents && <p className="fine-print">The AI suggests {money(product.suggested_price_cents)}. {product.price_reason}</p>}
          <button className="outline-button" type="submit" disabled={busy}>Save</button>
        </form>
        {kept > 0 && (
          <p>You keep about <strong>{money(kept)}</strong> of each sale after the card fee. If the ads cost more than that for one sale, you lose money.
            {product.ad_spend_limit_cents > 0 && ` To earn back the full ad limit of ${money(product.ad_spend_limit_cents)}, you need ${count(Math.ceil(product.ad_spend_limit_cents / kept), 'sale')}.`}</p>
        )}
        {connected && product.ad_spend_limit_cents > 0 && <p className="fine-print">Ads have spent {money(spent)} of {money(product.ad_spend_limit_cents)}.</p>}
      </div>
      <div>
        <h3>{product.live ? 'On sale' : 'Before it can go on sale'}</h3>
        {(!product.live || product.unpublished_changes) && (
          <ul className="steps">{steps.map(([step, done]) => <li key={step} className={done ? 'done' : undefined}><span aria-hidden="true">{done ? '✓' : '○'}</span>{step}<small>{done ? 'Done' : 'To do'}</small></li>)}</ul>
        )}
        {product.live && <p className="breakable"><WebLink url={product.sales_link} /></p>}
        <p>{product.sales_count ? `Sold ${count(product.sales_count, 'time')}, ${money(product.sales_cents)} in total.` : 'Not sold yet.'}</p>
        <div className="button-row">
          {(!product.live || product.unpublished_changes) && <button className="solid-button" type="button" disabled={locked || !ready} onClick={publish}>{product.live ? 'Put the new version on sale' : 'Put on sale'}</button>}
          {product.live && <button className="link-button" type="button" disabled={busy} onClick={unpublish}>Take off sale</button>}
        </div>
      </div>
    </div>
  )
}

export default function ProductDetail({ product, campaigns, channels, tab, onTab, onTalk, onReload }) {
  const { busy, run, message } = useAction()
  const act = (work, done) => run(async () => { await work(); await onReload() }, done)
  const locked = busy || Boolean(product.working)
  const use = (part, number) => act(() => api.useProductVersion(product.id, part, number))
  const spent = campaigns.filter((item) => item.product_id === product.id).reduce((total, item) => total + (item.spend_cents || 0), 0)
  const failed = !product.working && product.check && !product.check.passed
  const remove = () => {
    if (window.confirm(`Remove “${product.title}”?${product.live ? ' It goes off sale and its ads stop.' : ''} You can bring it back later.`)) act(() => api.removeProduct(product.id))
  }

  return (
    <section className="card" aria-label={product.title}>
      <div className="record-head"><h2>{product.title}</h2><span className="status-tag">{productStatus(product)}</span></div>
      {product.working && <div className="work" role="status"><div className="work-line" /><p>{product.working}. A new product takes 5 to 10 minutes, a change one or two. You can leave this page, the work goes on.</p></div>}
      {product.problem && <p className="form-error" role="alert">{product.problem} <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.retryProduct(product.id))}>Try again</button></p>}
      {failed && (
        <div className="form-error" role="alert">
          <strong>Fix this before it can go on sale:</strong>
          <ul>{product.check.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
          <button className="outline-button" type="button" onClick={() => onTalk('Please fix what the safety check found.')}>Fix it with the chat</button>
        </div>
      )}
      {message}
      <div className="product-bar">
        <Choice label="Parts of this product" options={TABS} value={tab} onChange={onTab} />
        <div className="button-row">
          <button className="link-button" type="button" onClick={() => onTalk('')}>Change something</button>
          <button className="link-button" type="button" disabled={locked} onClick={remove}>Remove</button>
        </div>
      </div>
      {tab === 'content' && <Inside product={product} busy={busy} locked={locked} run={run} onUse={use} />}
      {tab === 'page' && <SalesPage product={product} locked={locked} onUse={use} />}
      {tab === 'ad' && <ProductAd product={product} campaigns={campaigns} channels={channels} busy={busy} locked={locked} run={run} act={act} onUse={use} />}
      {tab === 'search' && <ProductSearchAds product={product} campaigns={campaigns} channels={channels} locked={locked} act={act} onUse={use} />}
      {tab === 'sale' && <Sale key={`${product.price_cents}/${product.ad_spend_limit_cents}/${product.suggested_price_cents}`} product={product} spent={spent} connected={channels.length > 0} busy={busy} locked={locked} act={act} />}
      {tab === 'earnings' && <Earnings key={product.price_cents} product={product} />}
      {product.check?.notes.length > 0 && !product.working && <details className="spaced"><summary>Notes from the safety check</summary><ul>{product.check.notes.map((note) => <li key={note}>{note}</li>)}</ul></details>}
    </section>
  )
}
