import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { money } from '../money'
import MarketIdeas from './MarketIdeas'
import ProductChat from './ProductChat'
import ProductDetail, { PARTS, productStatus } from './ProductDetail'
import ProductPicture from './ProductPicture'
import { useAction } from './useAction'

function Shelf({ products, removed, chosen, onOpen, onTalk, onReload }) {
  const { busy, run, message } = useAction()
  const restore = (id) => run(async () => { await api.restoreProduct(id); await onReload(); onOpen(id) })
  return (
    <section className="card">
      <div className="record-head"><h2>Digital products</h2><button className="outline-button" type="button" onClick={() => onTalk('Make a new product: ')}>Add a product</button></div>
      {message}
      {!products.length && <p>No products yet. Press “Make this a product” on one of the market ideas below, or tell the chat what to make.</p>}
      <div className="shelf">
        {products.map((product) => (
          <button type="button" key={product.id} className={product.id === chosen ? 'shelf-item active' : 'shelf-item'} aria-pressed={product.id === chosen} onClick={() => onOpen(product.id)}>
            {product.versions.cover ? <ProductPicture product={product} name="cover" alt="" /> : <span className={product.working ? 'product-picture waiting' : 'product-picture'} />}
            <strong>{product.title}</strong>
            <small>{productStatus(product)}{product.price_cents > 0 && ` · ${money(product.price_cents)}`}</small>
          </button>
        ))}
      </div>
      {removed.length > 0 && (
        <details className="spaced"><summary>Removed products ({removed.length})</summary>
          <ul className="plain-list">{removed.map((product) => <li key={product.id}>{product.title}<button className="link-button" type="button" disabled={busy} onClick={() => restore(product.id)}>Bring back</button></li>)}</ul>
        </details>
      )}
    </section>
  )
}

export default function DigitalProducts() {
  const [shelf, setShelf] = useState(null)
  const [ideas, setIdeas] = useState(null)
  const [campaigns, setCampaigns] = useState([])
  const [chat, setChat] = useState(null)
  const [detail, setDetail] = useState(null)
  const [chosen, setChosen] = useState('')
  const [tab, setTab] = useState('content')
  const [topic, setTopic] = useState('product') // what the chat is about: the open product, an idea's id, or nothing
  const [draft, setDraft] = useState('')
  const [chatOpen, setChatOpen] = useState(false) // only matters on small screens
  const [round, setRound] = useState(0)
  const loading = useAction()
  const talking = useAction()
  const known = useRef(null)
  const workspace = useRef(null)
  const input = useRef(null)

  function open(id) {
    setChosen(id)
    setTopic('product')
  }

  function showShelf(found) {
    // Whatever is new, whether from a button or from the chat, is what they want to see.
    const added = known.current && found.products.find(({ id }) => !known.current.has(id))
    known.current = new Set([...found.products, ...found.removed].map(({ id }) => id))
    setShelf(found)
    if (added) { open(added.id); setTab('content') }
  }

  async function reload() {
    // One part that cannot be read does not hide the others.
    const results = await Promise.allSettled([api.products(), api.ideas(), api.campaigns(), api.productChat()])
    results.forEach(({ status, value }, at) => { if (status === 'fulfilled') [showShelf, setIdeas, setCampaigns, setChat][at](value) })
    setRound((number) => number + 1)
    const failure = results.find(({ status }) => status === 'rejected')
    if (failure) throw failure.reason
  }

  useEffect(() => { loading.run(reload) }, [])

  // Look again while the AI is at work.
  const pause = chat?.answering ? 2000 : shelf?.products.some(({ working }) => working) || ideas?.ideas.some(({ checking }) => checking) ? 4000 : 0
  useEffect(() => {
    if (!pause) return undefined
    const timer = setTimeout(() => loading.run(reload), pause)
    return () => clearTimeout(timer)
  }, [pause, round])

  const summary = shelf?.products.find(({ id }) => id === chosen) || shelf?.products[0]
  useEffect(() => {
    let active = true
    if (summary) loading.run(async () => { const found = await api.product(summary.id); if (active) setDetail(found) })
    return () => { active = false }
  }, [summary?.id, summary?.updated_at, tab === 'earnings']) // Visits come in without a change to the product.
  const product = summary && (detail?.id === summary.id ? { ...detail, ...summary } : summary)

  const idea = ideas?.ideas.find(({ id }) => id === topic)
  const about = idea ? { idea_id: idea.id, label: idea.title }
    : topic === 'product' && product ? { product_id: product.id, part: tab in PARTS ? tab : '', label: `${product.title}${tab in PARTS ? `, ${PARTS[tab]}` : ''}` } : null

  function talk(text, ideaId = 'product') {
    setTopic(ideaId)
    setDraft(text)
    setChatOpen(true)
    setTimeout(() => input.current?.focus())
  }

  function ask(text) {
    const { label, ...ids } = about || {}
    talking.run(async () => { setChat(await api.askProductChat({ text, ...ids })); setDraft('') })
  }

  function made(id) {
    open(id)
    setTab('content')
    workspace.current?.scrollIntoView?.()
  }

  return (
    <div className="studio">
      <div className="studio-main">
        {loading.message}
        {!shelf && !loading.message && <p className="loading" role="status">Loading products…</p>}
        {shelf && <Shelf {...shelf} chosen={summary?.id} onOpen={open} onTalk={(text) => talk(text, '')} onReload={reload} />}
        <div className="workspace" ref={workspace}>
          {product && <ProductDetail key={product.id} product={product} campaigns={campaigns} channels={shelf.ad_channels || []} tab={tab} onTab={(next) => { setTab(next); setTopic('product') }} onTalk={(text) => talk(text)} onReload={reload} />}
        </div>
        {ideas && <MarketIdeas {...ideas} products={shelf?.products || []} onMade={made} onOpen={made} onTalk={(text, ideaId = '') => talk(text, ideaId)} onReload={reload} />}
      </div>
      <ProductChat chat={chat} about={about} draft={draft} onDraft={setDraft} onAsk={ask} onForget={() => setTopic('')} onNew={() => talking.run(async () => setChat(await api.newProductChat()))}
        busy={talking.busy} message={talking.message} open={chatOpen} onOpen={setChatOpen} input={input} />
    </div>
  )
}
