import { useEffect, useMemo, useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { api } from './api'
import heroImage from './assets/marketing-hero.svg'

const stripePublicKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || ''
const stripePromise = stripePublicKey ? loadStripe(stripePublicKey) : null
const VALID_PAGES = ['access', 'signup', 'login', 'portal']

function SiteHeader({ activePage, onNavigate, isAuthed }) {
  return (
    <header className="site-header">
      <div className="header-copy">
        <p className="eyebrow">DIGITAL PRODUCTS</p>
        <h1>Lead Intelligence Portal</h1>
      </div>
      <span className="badge">{isAuthed ? 'PORTAL ACCESS' : 'CLIENT ACCESS'}</span>
      <nav className="site-nav">
        <button type="button" className={activePage === 'signup' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate('signup')}>
          Sign Up
        </button>
        <button type="button" className={activePage === 'login' || activePage === 'portal' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate(isAuthed ? 'portal' : 'login')}>
          {isAuthed ? 'Portal' : 'Portal Login'}
        </button>
      </nav>
    </header>
  )
}

function AccessPage({ onNavigate, isAuthed }) {
  return (
    <section className="access-layout">
      <div className="access-intro card">
        <div className="section-heading">
          <p className="eyebrow">B2B LEAD INTELLIGENCE</p>
          <span className="badge">WELCOME</span>
        </div>
        <h2>Turn buyer intent into qualified leads.</h2>
        <p>Choose an option to create a business account or sign in to the internal portal.</p>
        <img src={heroImage} alt="Lead intelligence workflow illustration" className="hero-image" />
      </div>

      <div className="access-options">
        <section className="card access-card">
          <div className="section-heading">
            <p className="eyebrow">NEW BUSINESS</p>
            <span className="access-index">01</span>
          </div>
          <h2>Sign Up</h2>
          <p>Register your business, share your offer, and set your spend preference.</p>
          <button type="button" className="primary-button" onClick={() => onNavigate('signup')}>
            Create an Account
          </button>
        </section>

        <section className="card access-card">
          <div className="section-heading">
            <p className="eyebrow">RETURNING USER</p>
            <span className="access-index">02</span>
          </div>
          <h2>Portal Login</h2>
          <p>Sign in with your workspace password to access internal lead dashboards.</p>
          <button type="button" className="secondary-button" onClick={() => onNavigate(isAuthed ? 'portal' : 'login')}>
            {isAuthed ? 'Open Portal' : 'Continue to Login'}
          </button>
        </section>
      </div>
    </section>
  )
}

function LoginPage({ password, onPasswordChange, onSubmit, loading, error, onBack }) {
  return (
    <section className="auth-shell access-layout">
      <div className="access-intro card">
        <p className="eyebrow">SECURE WORKSPACE</p>
        <h2>Portal Login</h2>
        <p>Enter your workspace password to continue to the lead intelligence dashboard.</p>
        <span className="badge">PRIVATE ACCESS</span>
      </div>
      <div className="auth-card card">
        <div className="section-heading">
          <p className="eyebrow">RETURNING USER</p>
          <span className="access-index">02</span>
        </div>
        <h2>Sign in</h2>
        <p className="chat-caption">Use your existing portal password.</p>
        {error ? <div className="error">{error}</div> : null}
        <form onSubmit={onSubmit} className="stack-form">
          <label>
            Password
            <input
              type="password"
              placeholder="Workspace password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
            />
          </label>
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <button type="button" className="text-button" onClick={onBack}>Back to access options</button>
      </div>
    </section>
  )
}

function SignupPaymentForm({ formData, setFormData, setupIntentSecret, stripeReady, onSignedUp }) {
  const stripe = useStripe()
  const elements = useElements()
  const [processing, setProcessing] = useState(false)
  const [feedback, setFeedback] = useState('')

  async function submit(event) {
    event.preventDefault()

    if (!formData.business_name.trim() || !formData.product_url.trim() || !formData.description.trim()) {
      setFeedback('Please complete all business details fields.')
      return
    }

    const spendCap = Number(formData.max_spend_per_lead_usd)
    if (!Number.isFinite(spendCap) || spendCap <= 0) {
      setFeedback('Please enter a valid spend cap per lead in USD.')
      return
    }

    if (!stripe || !elements) {
      setFeedback('Stripe is still loading. Please wait a moment.')
      return
    }

    try {
      setProcessing(true)
      setFeedback('')

      const { error: stripeError, setupIntent } = await stripe.confirmSetup({
        elements,
        redirect: 'if_required'
      })

      if (stripeError) {
        setFeedback(stripeError.message || 'Unable to save payment method.')
        return
      }

      await api.signupBusiness({
        business_name: formData.business_name,
        product_url: formData.product_url,
        description: formData.description,
        max_spend_per_lead_usd: spendCap,
        payment_method_id: setupIntent?.payment_method,
        setup_intent_id: setupIntent?.id
      })

      setFormData({ business_name: '', product_url: '', description: '', max_spend_per_lead_usd: '' })
      setFeedback('Signup successful. Your account is pending activation.')
      onSignedUp()
    } catch (err) {
      setFeedback(err.message || 'Signup failed. Please try again.')
    } finally {
      setProcessing(false)
    }
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      <label>
        Business Name
        <input
          value={formData.business_name}
          onChange={(e) => setFormData((prev) => ({ ...prev, business_name: e.target.value }))}
          placeholder="Acme Roofing LLC"
        />
      </label>

      <label>
        Product / Service Link
        <input
          value={formData.product_url}
          onChange={(e) => setFormData((prev) => ({ ...prev, product_url: e.target.value }))}
          placeholder="https://yourbusiness.com/offer"
        />
      </label>

      <label>
        Product / Service Description
        <textarea
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="Describe what you sell, target customer, and goals."
          rows={4}
        />
      </label>

      <label>
        Max Spend Per Lead (USD)
        <input
          type="number"
          min="1"
          step="0.01"
          value={formData.max_spend_per_lead_usd}
          onChange={(e) => setFormData((prev) => ({ ...prev, max_spend_per_lead_usd: e.target.value }))}
          placeholder="50"
        />
      </label>

      <label>
        Card Details (Stripe)
        <div className="stripe-shell">
          <PaymentElement />
        </div>
      </label>

      {feedback ? <div className="inline-feedback">{feedback}</div> : null}

      <button className="primary-button" type="submit" disabled={processing || !stripeReady || !setupIntentSecret}>
        {processing ? 'Submitting...' : 'Create Business Account'}
      </button>
    </form>
  )
}

function SignupPage() {
  const [formData, setFormData] = useState({
    business_name: '',
    product_url: '',
    description: '',
    max_spend_per_lead_usd: ''
  })
  const [setupIntentSecret, setSetupIntentSecret] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true

    async function initStripe() {
      if (!stripePublicKey) {
        setStatus('Set VITE_STRIPE_PUBLISHABLE_KEY to enable Stripe signup.')
        return
      }

      try {
        setLoading(true)
        const data = await api.createSignupSetupIntent()
        if (!active) return

        setSetupIntentSecret(data.client_secret || '')
        if (!data.client_secret) {
          setStatus('Unable to initialize Stripe setup intent.')
        }
      } catch (err) {
        if (!active) return
        setStatus(err.message || 'Unable to initialize billing form.')
      } finally {
        if (active) setLoading(false)
      }
    }

    initStripe()
    return () => {
      active = false
    }
  }, [])

  const elementsOptions = useMemo(
    () => ({
      clientSecret: setupIntentSecret,
      appearance: {
        theme: 'night',
        variables: {
          colorPrimary: '#c4cbd3',
          colorBackground: '#0f1318',
          colorText: '#edf1f4',
          colorDanger: '#d3d7dc'
        }
      }
    }),
    [setupIntentSecret]
  )

  return (
    <section className="content-shell">
      <div className="content-card">
        <p className="eyebrow">GET STARTED</p>
        <h2>Business Sign Up</h2>
        <p className="subtitle">Register your business and connect a card to pay per qualified lead.</p>
        {status ? <div className="error">{status}</div> : null}

        {loading ? <div className="loading">Preparing Stripe form...</div> : null}

        {stripePromise && setupIntentSecret ? (
          <Elements stripe={stripePromise} options={elementsOptions}>
            <SignupPaymentForm
              formData={formData}
              setFormData={setFormData}
              setupIntentSecret={setupIntentSecret}
              stripeReady={Boolean(stripePromise)}
              onSignedUp={() => setStatus('Business onboarding submitted successfully.')}
            />
          </Elements>
        ) : null}
      </div>
    </section>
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
    return VALID_PAGES.includes(hashPage) ? hashPage : 'access'
  })
  const [password, setPassword] = useState('')
  const [isAuthed, setIsAuthed] = useState(Boolean(api.getToken()))
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (isAuthed && activePage === 'login') {
      setActivePage('portal')
    }
  }, [isAuthed, activePage])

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

  async function handleLogin(event) {
    event.preventDefault()
    if (!password.trim()) return

    try {
      setAuthLoading(true)
      setAuthError('')
      await api.login(password.trim())
      setPassword('')
      setIsAuthed(true)
      setActivePage('portal')
    } catch (err) {
      setAuthError('Invalid password')
    } finally {
      setAuthLoading(false)
    }
  }

  return (
    <div className="page">
      <SiteHeader activePage={activePage} onNavigate={setActivePage} isAuthed={isAuthed} />

      {activePage === 'access' ? <AccessPage onNavigate={setActivePage} isAuthed={isAuthed} /> : null}
      {activePage === 'signup' ? <SignupPage /> : null}
      {activePage === 'login' ? (
        <LoginPage
          password={password}
          onPasswordChange={setPassword}
          onSubmit={handleLogin}
          loading={authLoading}
          error={authError}
          onBack={() => setActivePage('access')}
        />
      ) : null}
      {activePage === 'portal' ? (
        isAuthed ? (
          <PortalDashboard />
        ) : (
          <LoginPage
            password={password}
            onPasswordChange={setPassword}
            onSubmit={handleLogin}
            loading={authLoading}
            error={authError}
            onBack={() => setActivePage('access')}
          />
        )
      ) : null}
    </div>
  )
}
