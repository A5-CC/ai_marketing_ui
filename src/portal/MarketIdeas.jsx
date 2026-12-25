import { useState } from 'react'
import { api } from '../api'
import { shortDate } from '../money'
import MarketDialog, { Checking, MarketSummary } from './Market'
import { useAction } from './useAction'

export default function MarketIdeas({ ideas, removed, products, onMade, onOpen, onTalk, onReload }) {
  const [shown, setShown] = useState('')
  const { busy, run, message } = useAction()
  const act = (work, done) => run(async () => { await work(); await onReload() }, done)
  const make = (idea) => run(async () => { const made = await api.makeProduct(idea.id); await onReload(); onMade(made.id) })
  const check = (idea) => act(() => api.checkIdea(idea.id))
  const open = ideas.find(({ id, market }) => id === shown && market)

  return (
    <section className="card">
      <div className="record-head"><h2>Market ideas</h2><button className="outline-button" type="button" onClick={() => onTalk('Find me new product ideas for ')}>Find new ideas</button></div>
      <p className="fine-print">Prices, sales and numbers of people come from web pages, each with its link. The scores from 0 to 100 are the AI’s judgment of them.</p>
      {!open && message}
      {!ideas.length && <p>No ideas on the list. Ask the chat to find some.</p>}
      <div className="idea-grid">
        {ideas.map((idea) => {
          const made = products.filter((product) => product.idea_id === idea.id)
          const { market, checking, check_problem: problem } = idea
          return (
            <article className="idea" key={idea.id} aria-label={idea.title}>
              <div className="record-head"><h3>{idea.title}</h3>{market && <span className="idea-score">{idea.opportunity_score}<small>/100</small></span>}</div>
              <p className="fine-print">{idea.category}{market && ` · Demand ${idea.demand_score} · Competition ${idea.competition_score}`}</p>
              <p>{idea.problem}</p>
              <p><strong>What others miss:</strong> {idea.gap}</p>
              {market && <MarketSummary market={market} />}
              {checking && <Checking />}
              {problem && !checking && <p className="form-error" role="alert">{problem}</p>}
              {market && <p className="fine-print">Checked on {shortDate(market.checked_at)}. <button className="link-button" type="button" onClick={() => setShown(idea.id)}>All figures and what it could earn</button></p>}
              {!market && !checking && <p>{!problem && 'There are no figures on this market yet. '}<button className="link-button" type="button" disabled={busy} onClick={() => check(idea)}>Check the market</button></p>}
              {made.map((product) => <p key={product.id}>Made: <button className="link-button" type="button" onClick={() => onOpen(product.id)}>{product.title}</button></p>)}
              <div className="button-row">
                <button className={made.length ? 'outline-button' : 'solid-button'} type="button" disabled={busy} onClick={() => make(idea)}>{made.length ? 'Make another product' : 'Make this a product'}</button>
                <button className="link-button" type="button" onClick={() => onTalk('', idea.id)}>Discuss</button>
                <button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.removeIdea(idea.id))}>Remove</button>
              </div>
            </article>
          )
        })}
      </div>
      {open && <MarketDialog key={open.id} idea={open} busy={busy} message={message} onCheck={() => check(open)} onClose={() => setShown('')} />}
      {removed.length > 0 && (
        <details className="spaced"><summary>Removed ideas ({removed.length})</summary>
          <ul className="plain-list">{removed.map((idea) => <li key={idea.id}>{idea.title}<button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.restoreIdea(idea.id))}>Bring back</button></li>)}</ul>
        </details>
      )}
    </section>
  )
}
