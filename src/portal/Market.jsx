import Dialog from '../Dialog'
import { money, shortDate } from '../money'
import { Estimate } from './Earnings'
import WebLink from './WebLink'

const whole = (value) => value.toLocaleString('en-US')
const rounded = (cents) => (cents < 10000 ? money(cents) : `$${whole(Math.round(cents / 100))}`)
const weekly = (sales) => (sales < 1 ? 'less than 1' : `about ${whole(Math.round(sales))}`)
const from = ({ site, dated }) => `${site}${dated ? `, page from ${new Date(`${dated}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : ''}`

// The figures that matter most, short enough for a card. Each one links to the page it stands on.
export function MarketSummary({ market }) {
  const { kinds: [kind], prices, shops: [best] } = market
  return (
    <dl className="idea-market">
      {kind && <div><dt>What sellers really take in</dt><dd><WebLink url={kind.url}>{kind.name}, on Whop</WebLink>: half of the {whole(kind.sellers)} sellers took in less than {rounded(kind.middle_cents)} in {kind.days} days{kind.tenth_cents !== null && `, one in ten more than ${rounded(kind.tenth_cents)}`}</dd></div>}
      {prices && <div><dt>What similar products cost</dt><dd>{prices.paid > 1 ? `${money(prices.low)} to ${money(prices.high)}, the middle one ${money(prices.middle)}` : money(prices.low)}</dd></div>}
      {best && <div><dt>The strongest shop found</dt><dd><WebLink url={best.url}>{best.name}</WebLink>: {whole(best.sales)} sales of everything it offers{best.sales_per_week ? `, ${weekly(best.sales_per_week)} a week` : ''}</dd></div>}
    </dl>
  )
}

export function Checking() {
  return <div className="work" role="status"><div className="work-line" /><p>Checking the market. This usually takes a minute or two.</p></div>
}

export default function MarketDialog({ idea, busy, message, onCheck, onClose }) {
  const { market, reasons } = idea
  const { kinds } = market
  return (
    <Dialog title={`The market for “${idea.title}”`} wide onClose={onClose}>
      <div className="portal">
        <div className="record-head">
          <p>Checked on {shortDate(market.checked_at)}. The AI read {whole(market.pages_read)} pages, and every figure was compared with the page it links to.</p>
          <button className="outline-button" type="button" disabled={busy || idea.checking} onClick={onCheck}>Check again</button>
        </div>
        {message}
        {idea.checking && <Checking />}
        {idea.check_problem && <p className="form-error" role="alert">{idea.check_problem} These are the figures from before.</p>}
        {kinds.length > 0 && (
          <section aria-label="What sellers really take in">
            <h3>What sellers really take in</h3>
            <div className="table-scroll"><table className="records numbers months">
              <thead><tr><th>Kind of product</th><th>All together</th><th>Half: less than</th><th>One in ten: more than</th></tr></thead>
              <tbody>{kinds.map((kind) => (
                <tr key={kind.name}><th scope="row"><WebLink url={kind.url}>{kind.name}</WebLink><small>{whole(kind.sellers)} sellers, {money(kind.order_cents)} an order on average</small></th><td>{rounded(kind.all_cents)}</td><td><strong>{rounded(kind.middle_cents)}</strong></td><td>{kind.tenth_cents === null ? '–' : rounded(kind.tenth_cents)}</td></tr>
              ))}</tbody>
            </table></div>
            <p className="fine-print">All payments of the last {kinds[0].days} days on Whop, a marketplace for creators, as Whop counts them. Whoever sold nothing is not counted, and neither are sales elsewhere, such as on Etsy.</p>
          </section>
        )}
        <Estimate price={Math.max(100, Math.round((kinds[0]?.order_cents || market.prices?.middle || 1900) / 100) * 100)} />
        {market.shops.length > 0 && (
          <section aria-label="The strongest shops found">
            <h3>The strongest shops found</h3>
            <div className="table-scroll"><table className="records numbers">
              <thead><tr><th>Shop</th><th>Sales so far</th><th>A week, on average</th></tr></thead>
              <tbody>{market.shops.map((shop) => (
                <tr key={shop.name}><th scope="row"><WebLink url={shop.url}>{shop.name}</WebLink><small>{shop.open_for || shop.site}</small></th><td>{whole(shop.sales)}</td><td>{shop.sales_per_week ? weekly(shop.sales_per_week) : '–'}</td></tr>
              ))}</tbody>
            </table></div>
            <p className="fine-print">Sales, and most ratings, count everything a shop offers. One product sells less than that. Nobody publishes what a single product sells or earns.</p>
          </section>
        )}
        {market.facts.length > 0 && (
          <section aria-label="How big the market is">
            <h3>How big the market is</h3>
            <ul className="market-facts">{market.facts.map((fact) => <li key={fact.quote}>{fact.says} <small><WebLink url={fact.url}>{from(fact)}</WebLink></small></li>)}</ul>
          </section>
        )}
        <section aria-label="What the AI makes of it">
          <h3>What the AI makes of it</h3>
          <dl className="figures">{[['Opportunity', idea.opportunity_score], ['Demand', idea.demand_score], ['Competition', idea.competition_score]].map(([label, score]) => <div key={label}><dt>{label}</dt><dd>{score}<small> of 100</small></dd></div>)}</dl>
          {reasons && <p>{reasons}</p>}
        </section>
        <section aria-label="Similar products">
          <h3>Similar products</h3>
          {!market.similar.length && <p>None were found with a price in US dollars.</p>}
          {market.similar.length > 0 && (
            <div className="table-scroll"><table className="records numbers">
              <thead><tr><th>Product</th><th>Ratings</th><th>Price</th></tr></thead>
              <tbody>{market.similar.map((item) => (
                <tr key={`${item.name}${item.price_cents}`}><th scope="row"><WebLink url={item.url}>{item.name}</WebLink><small>{from(item)}</small></th><td>{item.ratings === null ? '–' : whole(item.ratings)}</td><td>{item.price_cents ? money(item.price_cents) : 'Free'}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </div>
    </Dialog>
  )
}
