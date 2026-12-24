import { api } from '../api'
import { useAction } from './useAction'

export default function MarketIdeas({ ideas, removed, products, onMade, onOpen, onTalk, onReload }) {
  const { busy, run, message } = useAction()
  const act = (work, done) => run(async () => { await work(); await onReload() }, done)
  const make = (idea) => run(async () => { const made = await api.makeProduct(idea.id); await onReload(); onMade(made.id) })

  return (
    <section className="card">
      <div className="record-head"><h2>Market ideas</h2><button className="outline-button" type="button" onClick={() => onTalk('Find me new product ideas for ')}>Find new ideas</button></div>
      <p className="fine-print">Scores go from 0 to 100. They are the AI’s own estimate, not sales figures.</p>
      {message}
      {!ideas.length && <p>No ideas on the list. Ask the chat to find some.</p>}
      <div className="idea-grid">
        {ideas.map((idea) => {
          const made = products.filter((product) => product.idea_id === idea.id)
          return (
            <article className="idea" key={idea.id}>
              <div className="record-head"><h3>{idea.title}</h3><span className="idea-score">{idea.opportunity_score}<small>/100</small></span></div>
              <p className="fine-print">{idea.category} · Demand {idea.demand_score} · Competition {idea.competition_score}</p>
              <p>{idea.problem}</p>
              <p><strong>What others miss:</strong> {idea.gap}</p>
              {idea.reasons && <details><summary>Why this score</summary><p>{idea.reasons}</p></details>}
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
      {removed.length > 0 && (
        <details className="spaced"><summary>Removed ideas ({removed.length})</summary>
          <ul className="plain-list">{removed.map((idea) => <li key={idea.id}>{idea.title}<button className="link-button" type="button" disabled={busy} onClick={() => act(() => api.restoreIdea(idea.id))}>Bring back</button></li>)}</ul>
        </details>
      )}
    </section>
  )
}
