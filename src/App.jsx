import { useEffect, useState } from 'react'
import { api } from './api'

function LoginGate({ password, onPasswordChange, onSubmit, loading, error }) {
  return (
    <div className="login-wrap">
      <section className="login-card card">
        <h2>Sign in</h2>
        <p className="chat-caption">Enter workspace password to access product research data.</p>
        {error ? <div className="error">{error}</div> : null}
        <form onSubmit={onSubmit} className="chat-form">
          <input
            type="password"
            placeholder="Workspace password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </div>
  )
}

export default function App() {
  const [ideas, setIdeas] = useState([])
  const [selectedIdea, setSelectedIdea] = useState(null)
  const [password, setPassword] = useState('')
  const [isAuthed, setIsAuthed] = useState(Boolean(api.getToken()))
  const [chatInput, setChatInput] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [marketResults, setMarketResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [chatLoading, setChatLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      if (!isAuthed) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')
        const ideasData = await api.getIdeas('', 25)
        if (!active) return

        setIdeas(ideasData)

        if (ideasData.length) {
          const firstId = ideasData[0].id
          const detail = await api.getIdeaById(firstId)
          if (!active) return
          setSelectedIdea(detail)
        }

        const broadQuery = 'top-selling digital product opportunities with market gaps'
        const broadSearch = await api.searchMarket(broadQuery, 8)
        if (!active) return

        const initialIdeas = broadSearch.ideas || []
        setMarketResults(initialIdeas)
        setChatHistory([
          {
            role: 'assistant',
            text:
              initialIdeas.length > 0
                ? `Top themes found: ${initialIdeas.map((idea) => idea.title).join(', ')}`
                : 'No broad opportunities found yet. Try a niche prompt.'
          }
        ])
      } catch (err) {
        if (!active) return
        if (String(err.message).startsWith('401:')) {
          api.logout()
          setIsAuthed(false)
          setError('Session expired. Sign in again.')
          return
        }
        setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [isAuthed])

  async function handleLogin(event) {
    event.preventDefault()
    if (!password.trim()) return

    try {
      setLoading(true)
      setError('')
      await api.login(password.trim())
      setPassword('')
      setIsAuthed(true)
    } catch (err) {
      setError('Invalid password')
    } finally {
      setLoading(false)
    }
  }

  async function selectIdea(ideaId) {
    try {
      setError('')
      const detail = await api.getIdeaById(ideaId)
      setSelectedIdea(detail)
    } catch (err) {
      if (String(err.message).startsWith('401:')) {
        api.logout()
        setIsAuthed(false)
        setError('Session expired. Sign in again.')
        return
      }
      setError(err.message)
    }
  }

  async function runMarketSearch(event) {
    event.preventDefault()
    const query = chatInput.trim()
    if (!query) return

    setChatHistory((prev) => [...prev, { role: 'user', text: query }])
    setChatInput('')

    try {
      setChatLoading(true)
      setError('')
      const result = await api.searchMarket(query, 10)
      const refinedIdeas = result.ideas || []
      setMarketResults(refinedIdeas)
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            refinedIdeas.length > 0
              ? `Refined results: ${refinedIdeas.map((idea) => idea.title).join(', ')}`
              : 'No matching ideas for that niche yet. Try another prompt.'
        }
      ])
    } catch (err) {
      if (String(err.message).startsWith('401:')) {
        api.logout()
        setIsAuthed(false)
        setError('Session expired. Sign in again.')
        return
      }
      setError(err.message)
    } finally {
      setChatLoading(false)
    }
  }

  function logout() {
    api.logout()
    setIsAuthed(false)
    setIdeas([])
    setSelectedIdea(null)
    setChatHistory([])
    setMarketResults([])
  }

  if (!isAuthed) {
    return (
      <LoginGate
        password={password}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
        loading={loading}
        error={error}
      />
    )
  }

  return (
    <div className="page">
      <header className="topbar">
        <div />
      </header>

      {error ? <div className="error">{error}</div> : null}

      <main className="dashboard-grid">
        <div className="left-column">
          <section className="graph-panel card">
            <div className="panel-head">
              <div />
              <div className="panel-actions">
                <span className="pill">{ideas.length} ideas</span>
                <button className="ghost-button" onClick={logout} type="button">
                  Log out
                </button>
              </div>
            </div>

            {loading ? (
              <div className="loading">Loading dashboard...</div>
            ) : (
              <div className="graph-content">
                <div className="idea-list">
                  {ideas.map((idea) => (
                    <button
                      key={idea.id}
                      className={selectedIdea?.id === idea.id ? 'idea-item active' : 'idea-item'}
                      onClick={() => selectIdea(idea.id)}
                    >
                      <strong>{idea.title}</strong>
                      <span>{idea.category}</span>
                      <span>Opportunity: {idea.opportunity_score}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="metrics-panel card">
            <p className="panel-kicker">Selected Idea Metrics</p>
            {!selectedIdea ? (
              <div className="empty">Select an idea card to view platform sales metrics.</div>
            ) : (
              <>
                <div className="idea-meta">
                  <h3>{selectedIdea.title}</h3>
                  <p>{selectedIdea.problem}</p>
                  <p>
                    <strong>Gap:</strong> {selectedIdea.gap}
                  </p>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th>Listings</th>
                      <th>Sales / Week</th>
                      <th>Avg Price (USD)</th>
                      <th>Est. Monthly Revenue (USD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedIdea.platforms.map((platform) => (
                      <tr key={platform.name}>
                        <td>{platform.name}</td>
                        <td>{platform.listing_count}</td>
                        <td>{platform.sales_frequency_per_week}</td>
                        <td>{platform.avg_price_usd}</td>
                        <td>{platform.est_monthly_revenue_usd}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>

        <section className="chat-panel card">
          <div className="panel-head">
            <h2>Research</h2>
          </div>
          <p className="chat-caption">Ask for niches, then review top ideas below.</p>

          <div className="chat-history">
            {chatHistory.map((msg, idx) => (
              <div key={`${msg.role}-${idx}`} className={msg.role === 'user' ? 'chat-bubble user' : 'chat-bubble assistant'}>
                {msg.text}
              </div>
            ))}
          </div>

          <form onSubmit={runMarketSearch} className="chat-form">
            <input
              placeholder="Ask for a product niche..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" disabled={chatLoading}>
              {chatLoading ? 'Thinking...' : 'Send'}
            </button>
          </form>

          <p className="chat-caption">Top ideas</p>

          <div className="market-results">
            {loading ? (
              <div className="loading">Loading top ideas...</div>
            ) : marketResults.length === 0 ? (
              <div className="empty">No top ideas available right now.</div>
            ) : (
              marketResults.map((idea) => (
                <article
                  key={idea.id}
                  className={selectedIdea?.id === idea.id ? 'market-card active' : 'market-card'}
                  onClick={() => selectIdea(idea.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      selectIdea(idea.id)
                    }
                  }}
                >
                  <h4>{idea.title}</h4>
                  <p>{idea.gap}</p>
                  <small>
                    Demand {idea.demand_score} • Competition {idea.competition_score} • Opportunity {idea.opportunity_score}
                  </small>
                </article>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
