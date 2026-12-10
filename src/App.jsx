import { useEffect, useState } from 'react'
import { api } from './api'

const VALID_PAGES = ['access', 'signup', 'login', 'portal']
const REMAS_LOGO_URL = 'https://a5-rd.github.io/remas_ui/logo.png'

function SiteHeader({ activePage, onNavigate, isAuthed }) {
  return (
    <header className="site-header">
      <div className="header-copy">
        <p className="eyebrow">DIGITAL PRODUCTS</p>
        <h1>Lead Intelligence Portal</h1>
      </div>
      {activePage !== 'portal' ? (
        <span className="badge">{isAuthed ? 'PORTAL ACCESS' : 'CLIENT ACCESS'}</span>
      ) : null}
      {activePage !== 'portal' ? (
        <nav className="site-nav">
          <button type="button" className={activePage === 'signup' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate('signup')}>
            Sign Up
          </button>
          <button type="button" className={activePage === 'login' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate(isAuthed ? 'portal' : 'login')}>
            {isAuthed ? 'Portal' : 'Login'}
          </button>
        </nav>
      ) : null}
    </header>
  )
}

function AccessPage({ onNavigate, isAuthed }) {
  return (
    <section className="remas-login-screen">
      <div className="remas-login-card entry-card">
        <h2>Login/Sign Up</h2>
        <button className="primary-button" type="button" onClick={() => onNavigate('signup')}>
          Sign Up
        </button>
        <button className="primary-button" type="button" onClick={() => onNavigate(isAuthed ? 'portal' : 'login')}>
          Login
        </button>
      </div>
    </section>
  )
}

function LoginPage({ onSuccess, onBack }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [resetMode, setResetMode] = useState('login')
  const [challengeSession, setChallengeSession] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [resetOpen, setResetOpen] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    try {
      setLoading(true)
      if (resetMode === 'login') {
        const result = await api.login(email, password)
        if (result.challengeName === 'NEW_PASSWORD_REQUIRED') {
          setChallengeSession(result.session)
          setResetMode('new-password')
          setMessage('Choose a new password to finish signing in.')
          return
        }
        setPassword('')
        onSuccess()
      } else if (resetMode === 'new-password') {
        await api.completeNewPassword(email, newPassword, challengeSession)
        setPassword('')
        setNewPassword('')
        onSuccess()
      } else if (resetMode === 'forgot') {
        await api.forgotPassword(email)
        setResetMode('reset')
        setMessage('If the account exists, a verification code has been sent to its recovery email.')
      } else {
        await api.confirmPasswordReset(email, resetCode, newPassword)
        setResetMode('login')
        setResetOpen(false)
        setPassword('')
        setNewPassword('')
        setResetCode('')
        setMessage('Password updated. Sign in with your new password.')
      }
    } catch (err) {
      setError(err.message || 'Unable to complete that request. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const title = resetMode === 'new-password' ? 'Choose a New Password' : 'Login'

  function openPasswordReset() {
    setError('')
    setMessage('')
    setResetMode('forgot')
    setResetCode('')
    setNewPassword('')
    setResetOpen(true)
  }

  function closePasswordReset() {
    setError('')
    setMessage('')
    setResetMode('login')
    setResetOpen(false)
  }

  useEffect(() => {
    if (!resetOpen) return undefined

    function onKeyDown(event) {
      if (event.key === 'Escape') closePasswordReset()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetOpen])

  return (
    <section className="remas-login-screen">
      <div className="remas-login-card">
        <h2>{title}</h2>
        {error && !resetOpen ? <div className="error">{error}</div> : null}
        {message && !resetOpen ? <p className="signup-status" role="status">{message}</p> : null}
        <form onSubmit={submit} className="stack-form">
          {resetMode !== 'new-password' ? (
            <input
              className="remas-password-input"
              aria-label="Email address username"
              type="email"
              placeholder="Enter Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />
          ) : null}
          {resetMode === 'login' ? (
            <input
              className="remas-password-input"
              aria-label="Password"
              type="password"
              placeholder="Enter Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          ) : null}
          {resetMode === 'new-password' ? (
            <>
              <input
                className="remas-password-input"
                aria-label="New password"
                type="password"
                placeholder="New password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={12}
                required
              />
              <p className="signup-status">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
            </>
          ) : null}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Please wait…' : resetMode === 'login' ? 'Login' : resetMode === 'forgot' ? 'Send Reset Code' : resetMode === 'reset' ? 'Update Password' : 'Set Password'}
          </button>
        </form>
        {api.usesCognito && resetMode === 'login' ? (
          <button id="forgot-password" type="button" className="text-button login-forgot-button" onClick={openPasswordReset}>
            Forgot Password?
          </button>
        ) : null}
      </div>
      <button type="button" className="signup-back-button login-back-button" aria-label="Back to Login" title="Back to Login" onClick={onBack}>
        ↩
      </button>

      {resetOpen ? (
        <div className="reset-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePasswordReset() }}>
          <section className="remas-login-card reset-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-dialog-title">
            <button type="button" className="reset-dialog-close" aria-label="Close reset password dialog" onClick={closePasswordReset}>×</button>
            <h2 id="reset-dialog-title">{resetMode === 'forgot' ? 'Reset Password' : 'Enter Reset Code'}</h2>
            {error ? <div className="error">{error}</div> : null}
            {message ? <p className="reset-dialog-message" role="status">{message}</p> : null}
            <form onSubmit={submit} className="stack-form">
              {resetMode === 'forgot' ? (
                <input
                  className="remas-password-input"
                  aria-label="Email address for password reset"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              ) : (
                <>
                  <input
                    className="remas-password-input"
                    aria-label="Verification code"
                    placeholder="Enter verification code"
                    value={resetCode}
                    onChange={(event) => setResetCode(event.target.value)}
                    autoComplete="one-time-code"
                    required
                  />
                  <input
                    className="remas-password-input"
                    aria-label="New password"
                    type="password"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />
                  <p className="reset-dialog-message">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
                </>
              )}
              <button className="primary-button" type="submit" disabled={loading}>
                {loading ? 'Please wait…' : resetMode === 'forgot' ? 'Submit' : 'Update Password'}
              </button>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  )
}

function IntroSplash() {
  return (
    <div className="remas-intro" role="status" aria-label="Signing in">
      <img
        className="remas-intro-logo"
        src={REMAS_LOGO_URL}
        alt="REMAS"
      />
    </div>
  )
}

function SignupPage({ onBack }) {
  const [formData, setFormData] = useState({
    business_name: '',
    email: '',
    website_url: '',
    product_url: '',
    description: ''
  })
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setStatus('')

    try {
      setSubmitting(true)
      await api.signupBusiness(formData)
      setStatus('Thanks — your information has been submitted.')
      setFormData({ business_name: '', email: '', website_url: '', product_url: '', description: '' })
    } catch (error) {
      setStatus(error.message || 'Unable to submit right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="signup-page">
      <button type="button" className="signup-back-button signup-back-symbol" aria-label="Back to Login" title="Back to Login" onClick={onBack}>
        ↩
      </button>
      <section className="signup-form-shell">
        <div className="signup-form-card">
          <p className="eyebrow">SIGN UP</p>
          <h1>Tell us about your business</h1>
          <form className="signup-form" onSubmit={submit}>
            <label>
              Business name
              <input
                required
                autoComplete="organization"
                value={formData.business_name}
                onChange={(event) => setFormData((current) => ({ ...current, business_name: event.target.value }))}
                placeholder="Your business name"
              />
            </label>
            <label>
              Email address
              <input
                required
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={(event) => setFormData((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@yourbusiness.com"
              />
            </label>
            <label>
              Business website
              <input
                required
                type="url"
                autoComplete="url"
                value={formData.website_url}
                onChange={(event) => setFormData((current) => ({ ...current, website_url: event.target.value }))}
                placeholder="https://yourbusiness.com"
              />
            </label>
            <label>
              Product or service link to advertise
              <input
                required
                type="url"
                value={formData.product_url}
                onChange={(event) => setFormData((current) => ({ ...current, product_url: event.target.value }))}
                placeholder="https://yourbusiness.com/product"
              />
            </label>
            <label>
              Product or service description
              <textarea
                required
                rows={5}
                value={formData.description}
                onChange={(event) => setFormData((current) => ({ ...current, description: event.target.value }))}
                placeholder="Describe what you offer and who it is for."
              />
            </label>
            {status && <p className="signup-status" role="status">{status}</p>}
            <button className="signup-submit-button" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}

function PortalDashboard() {
  const [ideas, setIdeas] = useState([])
  const [selectedIdea, setSelectedIdea] = useState(null)
  const [chatInput, setChatInput] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [chatLoading, setChatLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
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

        setChatHistory([{ role: 'assistant', text: 'Ready. Ask for niches and I will refine lead opportunities.' }])
      } catch (err) {
        if (!active) return
        setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [])

  async function selectIdea(ideaId) {
    try {
      setError('')
      const detail = await api.getIdeaById(ideaId)
      setSelectedIdea(detail)
    } catch (err) {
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
      setError(err.message)
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <>
      {error ? <div className="error">{error}</div> : null}

      <main className="dashboard-grid">
        <div className="left-column">
          <section className="graph-panel card">
            <div className="panel-head">
              <h2>Client Ideas</h2>
              <div className="panel-actions">
                <span className="pill">{ideas.length} ideas</span>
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
            <h2>Chat</h2>
          </div>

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
        </section>
      </main>
    </>
  )
}

export default function App() {
  const [activePage, setActivePage] = useState(() => {
    const hashPage = window.location.hash.replace('#', '')
    return VALID_PAGES.includes(hashPage) ? hashPage : 'signup'
  })
  const [isAuthed, setIsAuthed] = useState(Boolean(api.getToken()))
  const [introPlaying, setIntroPlaying] = useState(false)
  const isLoginScreen = activePage === 'access' || activePage === 'login' || (activePage === 'portal' && !isAuthed)

  useEffect(() => {
    const currentHash = window.location.hash.replace('#', '')
    if (currentHash !== activePage) {
      window.history.replaceState(null, '', `#${activePage}`)
    }
  }, [activePage])

  useEffect(() => {
    function onHashChange() {
      const hashPage = window.location.hash.replace('#', '')
      if (VALID_PAGES.includes(hashPage)) {
        setActivePage(hashPage)
      }
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function handleLoginSuccess() {
    setIsAuthed(true)
    setIntroPlaying(true)
    window.setTimeout(() => {
      setIntroPlaying(false)
      setActivePage('portal')
    }, 7000)
  }

  return (
    <div className={isLoginScreen ? 'page page-login' : activePage === 'signup' ? 'page page-signup' : 'page'}>
      {activePage !== 'access' && activePage !== 'login' && activePage !== 'signup' && activePage !== 'portal' && <SiteHeader activePage={activePage} onNavigate={setActivePage} isAuthed={isAuthed} />}

      {activePage === 'access' ? <AccessPage onNavigate={setActivePage} isAuthed={isAuthed} /> : null}
      {activePage === 'signup' ? <SignupPage onBack={() => setActivePage('access')} /> : null}
      {activePage === 'login' ? (
        <LoginPage
          onSuccess={handleLoginSuccess}
          onBack={() => setActivePage('access')}
        />
      ) : null}
      {activePage === 'portal' ? (
        isAuthed ? (
          <PortalDashboard />
        ) : (
          <LoginPage
            onSuccess={handleLoginSuccess}
            onBack={() => setActivePage('access')}
          />
        )
      ) : null}
      {activePage === 'portal' && isAuthed ? (
        <button
          type="button"
          className="portal-logout-button"
          onClick={() => {
            api.logout()
            setIsAuthed(false)
            setActivePage('login')
          }}
        >
          Log Out
        </button>
      ) : null}
      {introPlaying && <IntroSplash />}
    </div>
  )
}
