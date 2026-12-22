import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { clearDraft, emptyDraft, passwordError, profileFromDraft, readDraft, sameEmail, writeDraft } from './onboarding'

const VALID_PAGES = ['access', 'signup', 'login', 'verify', 'portal']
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

function LoginPage({ onSuccess, onBack, onVerify, initialEmail = '' }) {
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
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
      if (resetMode === 'new-password' || resetMode === 'reset') {
        const validation = passwordError(newPassword, confirmPassword)
        if (validation) { setError(validation); return }
      }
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
        setConfirmPassword('')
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
        setConfirmPassword('')
        setResetCode('')
        setMessage('Password updated. Sign in with your new password.')
      }
    } catch (err) {
      if (err.name === 'UserNotConfirmedException') {
        setPassword('')
        onVerify(email)
        return
      }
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
    setConfirmPassword('')
    setResetOpen(true)
  }

  function closePasswordReset() {
    setError('')
    setMessage('')
    setResetMode('login')
    setNewPassword('')
    setConfirmPassword('')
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
        {!api.usesCognito ? <div className="error" role="alert">Cognito is not configured. Customer login and the paid portal are unavailable. Configure a public Cognito app client and rebuild.</div> : null}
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
              <input className="remas-password-input" aria-label="Confirm new password" type="password" placeholder="Confirm new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
            </>
          ) : null}
          <button className="primary-button" type="submit" disabled={loading || !api.usesCognito}>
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
                  <input className="remas-password-input" aria-label="Confirm new password" type="password" placeholder="Confirm new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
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

function SignupPage({ onBack, onVerify, onLogin, isAuthed, onResume }) {
  const [formData, setFormData] = useState(() => readDraft() || { ...emptyDraft })
  const [paymentMethod, setPaymentMethod] = useState('card')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [status, setStatus] = useState('')
  const [storageWarning, setStorageWarning] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function updateField(key, value) {
    const next = { ...formData, [key]: value }
    setFormData(next)
    if (!writeDraft(next)) setStorageWarning('Your business details are kept only while this page remains open because session storage is unavailable. Do not refresh or leave this tab before they are saved.')
    else setStorageWarning('')
  }

  async function submit(event) {
    event.preventDefault()
    setStatus('')

    try {
      if (isAuthed) {
        if (!sameEmail(formData.email, api.getEmail())) { setStatus('Business details must use the email of the signed-in account.'); return }
        onResume()
        return
      }
      const validation = passwordError(password, confirmation)
      if (validation) { setStatus(validation); return }
      setSubmitting(true)
      const result = await api.signup(formData.email, password)
      setPassword('')
      setConfirmation('')
      if (result.UserConfirmed) onLogin(formData.email)
      else onVerify(formData.email)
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
          <h1>{isAuthed ? 'Complete your business details' : 'Tell us about your business'}</h1>
          {!api.usesCognito && <div className="error" role="alert">Cognito is not configured. Signup is unavailable until a public app client is configured and the frontend is rebuilt.</div>}
          <form className="signup-form" onSubmit={submit}>
            <label>
              Business name
              <input
                required
                autoComplete="organization"
                value={formData.business_name}
                onChange={(event) => updateField('business_name', event.target.value)}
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
                onChange={(event) => updateField('email', event.target.value)}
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
                onChange={(event) => updateField('website_url', event.target.value)}
                placeholder="https://yourbusiness.com"
              />
            </label>
            <label>
              Product or service link to advertise
              <input
                required
                type="url"
                value={formData.product_url}
                onChange={(event) => updateField('product_url', event.target.value)}
                placeholder="https://yourbusiness.com/product"
              />
            </label>
            <label>
              Product or service description
              <textarea
                required
                rows={5}
                value={formData.description}
                onChange={(event) => updateField('description', event.target.value)}
                placeholder="Describe what you offer and who it is for."
              />
            </label>
            <fieldset className="payment-method-fieldset">
              <legend>Payment method</legend>
              <label className={paymentMethod === 'card' ? 'payment-method-option selected' : 'payment-method-option'}>
                <input type="radio" name="payment-method" value="card" checked={paymentMethod === 'card'} onChange={() => setPaymentMethod('card')} />
                <span className="payment-card-icon" aria-hidden="true">▣</span>
                <span><strong>Credit or debit card</strong><small>Secure card entry through Stripe Checkout</small></span>
              </label>
              <p className="payment-method-help">Your card is entered on Stripe’s secure checkout page after you verify your email and sign in. We never see or store your full card number.</p>
            </fieldset>
            {!isAuthed && <>
              <label>Password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required /></label>
              <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={12} required /></label>
              <p className="signup-status">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
              <p className="signup-payment-note">After you verify your email and sign in, we will open a secure Stripe Checkout page where you can enter your card details.</p>
            </>}
            {storageWarning && <p className="signup-status" role="alert">{storageWarning}</p>}
            {status && <p className="signup-status" role="alert">{status}</p>}
            <button className="signup-submit-button" type="submit" disabled={submitting || !api.usesCognito}>
              {submitting ? 'Submitting…' : isAuthed ? 'Save details' : 'Submit'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}

function VerifyPage({ initialEmail, onLogin, onBack }) {
  const [email, setEmail] = useState(initialEmail || '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Enter the code sent to your email. If you need a new code, request one below.')

  async function run(resend) {
    setError('')
    setMessage('')
    if (!email.trim()) { setError('Enter your email address first.'); return }
    try {
      setBusy(true)
      if (resend) {
        await api.resendConfirmation(email)
        setMessage('A new verification code was requested. Check your email and spam folder.')
      } else {
        await api.confirmSignup(email, code)
        onLogin(email)
      }
    } catch (err) {
      setError(err.message || 'Verification failed. Please try again.')
    } finally { setBusy(false) }
  }

  return (
    <section className="remas-login-screen">
      <div className="remas-login-card">
        <h2>Verify your email</h2>
        {message && <p className="login-message" role="status">{message}</p>}
        {error && <div className="error" role="alert">{error}</div>}
        <form className="stack-form" onSubmit={(event) => { event.preventDefault(); run(false) }}>
          <input type="email" aria-label="Email address" placeholder="Email address" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <input aria-label="Verification code" placeholder="Verification code" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required />
          <button className="primary-button" type="submit" disabled={busy || !api.usesCognito}>{busy ? 'Please wait…' : 'Verify email'}</button>
        </form>
        <button className="text-button" type="button" disabled={busy || !api.usesCognito} onClick={() => run(true)}>Resend verification code</button>
        <button className="text-button" type="button" onClick={() => onLogin(email)}>Back to login</button>
        {!api.usesCognito && <p className="login-message" role="alert">Cognito is not configured. Verification is unavailable.</p>}
      </div>
      <button type="button" className="signup-back-button login-back-button" aria-label="Back" onClick={onBack}>↩</button>
    </section>
  )
}

function ProfileSync({ onEdit, onPendingChange }) {
  const [draft, setDraft] = useState(() => readDraft())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const email = api.getEmail()
  const matches = draft && sameEmail(draft.email, email)
  const complete = draft && ['business_name', 'website_url', 'product_url', 'description'].every((key) => draft[key].trim())

  useEffect(() => {
    if (!draft || !matches || !complete) return undefined
    let active = true
    setBusy(true)
    setError('')
    api.saveProfile(profileFromDraft(draft)).then(() => {
      if (!active) return
      if (JSON.stringify(readDraft()) === JSON.stringify(draft)) clearDraft()
      const remaining = readDraft()
      setDraft(remaining)
      onPendingChange(Boolean(remaining))
    }).catch((err) => {
      if (active) setError(err.message || 'Unable to save business details.')
    }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [attempt]) // Draft is intentionally frozen for each save attempt.

  if (!draft) return null
  return (
    <section className="card profile-notice" aria-live="polite">
      <strong>Business details {busy ? 'are being saved' : 'not yet saved'}</strong>
      {!matches && <p>Your saved signup details belong to {draft.email || 'an unspecified email'}. Sign in with that account to save them; they will not be sent to this account.</p>}
      {matches && !complete && <p>Your business details are incomplete. Return to signup to finish them.</p>}
      {error && <p role="alert">Could not save your business details: {error} They remain in this tab for retry. If your session expired, log out and sign in again.</p>}
      {error && <button className="billing-button" type="button" disabled={busy} onClick={() => setAttempt((value) => value + 1)}>Retry saving details</button>}
      {!complete && <button className="billing-button" type="button" onClick={onEdit}>Edit details</button>}
      <button className="billing-button" type="button" disabled={busy} onClick={() => {
        if (window.confirm('Discard these unsaved business details? This cannot be undone.')) {
          clearDraft()
          setDraft(null)
          onPendingChange(false)
        }
      }}>Discard unsaved details</button>
    </section>
  )
}

function AdminMarketingWorkspace() {
  const [products, setProducts] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [selected, setSelected] = useState(null)
  const [provider, setProvider] = useState('google')
  const [headline, setHeadline] = useState('Build demand for this digital product')
  const [primaryText, setPrimaryText] = useState('Discover a focused digital product built around a validated market opportunity.')
  const [budget, setBudget] = useState('0')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setBusy(true)
    setError('')
    try {
      // Load independently so a campaign storage failure never hides the products.
      const [productResult, campaignResult] = await Promise.allSettled([api.adminProducts(), api.adminCampaigns()])
      if (productResult.status === 'fulfilled') {
        setProducts(productResult.value)
        setSelected((current) => current || productResult.value[0] || null)
      }
      if (campaignResult.status === 'fulfilled') setCampaigns(campaignResult.value)
      const failure = [productResult, campaignResult].find((result) => result.status === 'rejected')
      if (failure) throw failure.reason
    } catch (err) { setError(err.message || 'Unable to load the admin marketing workspace.') }
    finally { setBusy(false) }
  }

  useEffect(() => { load() }, [])

  async function syncProducts() {
    setBusy(true)
    setError('')
    try {
      const nextProducts = await api.syncAdminProducts()
      setProducts(nextProducts)
      setSelected(nextProducts[0] || null)
    } catch (err) { setError(err.message || 'Unable to sync mined product opportunities.') }
    finally { setBusy(false) }
  }

  async function createCampaign() {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const campaign = await api.createAdminCampaign(selected.id, { provider, headline, primary_text: primaryText, daily_budget_cents: Math.round(Number(budget || 0) * 100), audience: '', objective: 'conversions', call_to_action: 'Learn more' })
      setCampaigns((current) => [campaign, ...current])
    } catch (err) { setError(err.message || 'Unable to save the campaign draft.') }
    finally { setBusy(false) }
  }

  async function updateCampaign(campaign, action) {
    setBusy(true)
    setError('')
    try {
      const updated = await (action === 'launch' ? api.launchAdminCampaign(campaign.id) : api.stopAdminCampaign(campaign.id))
      setCampaigns((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (err) { setError(err.message || `Unable to ${action} campaign.`) }
    finally { setBusy(false) }
  }

  return (
    <section className="card admin-marketing-workspace" aria-label="Admin product marketing workspace">
      <div className="panel-head"><div><p className="panel-kicker">ADMIN PRODUCT LAB</p><h2>Products and ad campaigns</h2></div><button className="billing-button" type="button" onClick={syncProducts} disabled={busy}>{busy ? 'Working…' : 'Sync mined products'}</button></div>
      <p>Review RAG and analytics opportunities, prepare Google or Meta ad drafts, and launch only after provider credentials are configured.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="admin-marketing-grid">
        <div><h3>Potential digital products</h3>{products.length ? <div className="admin-product-list">{products.map((product) => <button type="button" className={selected?.id === product.id ? 'admin-product selected' : 'admin-product'} key={product.id} onClick={() => setSelected(product)}><strong>{product.title}</strong><span>{product.category} · Opportunity {product.opportunity_score}</span></button>)}</div> : <p>No saved products yet. Sync the mined opportunities to create the admin S3 catalog.</p>}</div>
        <div className="admin-ad-editor"><h3>Ad review</h3>{selected ? <><p><strong>{selected.title}</strong></p><label>Channel<select value={provider} onChange={(event) => setProvider(event.target.value)}><option value="google">Google Ads</option><option value="meta">Instagram / Facebook (Meta)</option></select></label><label>Headline<input value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={100} /></label><label>Primary text<textarea value={primaryText} onChange={(event) => setPrimaryText(event.target.value)} rows={4} maxLength={2000} /></label><label>Daily budget (USD)<input type="number" min="0" step="0.01" value={budget} onChange={(event) => setBudget(event.target.value)} /></label><div className="ad-preview"><span>{provider === 'meta' ? 'Instagram / Facebook preview' : 'Google preview'}</span><strong>{headline}</strong><p>{primaryText}</p><button type="button">Learn more</button></div><button className="billing-button" type="button" onClick={createCampaign} disabled={busy}>Save campaign draft</button></> : <p>Select a product to review an ad.</p>}</div>
      </div>
      <div className="admin-campaigns"><h3>Campaigns</h3>{campaigns.length ? campaigns.map((campaign) => <div className="admin-campaign-row" key={campaign.id}><span><strong>{campaign.provider === 'meta' ? 'Meta' : 'Google'} · {campaign.headline}</strong><small>Status: {campaign.status} · Spend: ${(Number(campaign.spend_cents || 0) / 100).toFixed(2)} · Impressions: {campaign.impressions || 0} · Clicks: {campaign.clicks || 0}</small></span><span>{campaign.status === 'draft' ? <button className="billing-button" type="button" onClick={() => updateCampaign(campaign, 'launch')} disabled={busy}>Launch</button> : null}{campaign.status !== 'stopped' ? <button className="billing-button danger-button" type="button" onClick={() => updateCampaign(campaign, 'stop')} disabled={busy}>Stop</button> : null}</span></div>) : <p>No campaign drafts yet.</p>}</div>
    </section>
  )
}

function PortalAccess({ onEdit }) {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState('')
  const [profilePending, setProfilePending] = useState(() => Boolean(readDraft()))
  const [paymentPromptOpen, setPaymentPromptOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState(null)
  const requestId = useRef(0)

  async function checkStatus() {
    const id = ++requestId.current
    setStatus(null)
    setError('')
    try {
      const result = await api.billingStatus()
      if (typeof result.active !== 'boolean' || typeof result.has_customer !== 'boolean') throw new Error('The billing status response is invalid.')
      if (id === requestId.current) setStatus(result)
      if (id === requestId.current && result.has_customer && api.paymentMethod) {
        try {
          const method = await api.paymentMethod()
          if (id === requestId.current) setPaymentMethod(method)
        } catch {
          if (id === requestId.current) setPaymentMethod({ has_card: null })
        }
      } else if (id === requestId.current) {
        setPaymentMethod({ has_card: false })
      }
    } catch (err) {
      if (id === requestId.current) setError(`Unable to verify billing status: ${err.message || 'Network error'}. Check the billing service configuration or try again. If your session expired, log out and sign in again.`)
    }
  }

  useEffect(() => {
    checkStatus()
    function onReturn() { if (document.visibilityState === 'visible') checkStatus() }
    window.addEventListener('pageshow', onReturn)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      requestId.current += 1
      window.removeEventListener('pageshow', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [])

  useEffect(() => {
    if (status?.active === false && !profilePending) setPaymentPromptOpen(true)
  }, [status, profilePending])

  async function openBilling(kind) {
    setActionError('')
    setBusy(kind)
    try {
      const result = await (kind === 'checkout' ? api.checkout() : api.billingPortal())
      const url = new URL(result.url)
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('The billing service returned an invalid redirect URL.')
      window.location.assign(url.href)
    } catch (err) {
      setActionError(`Unable to open ${kind === 'checkout' ? 'Checkout' : 'billing portal'}: ${err.message || 'Network error'}. Check the billing service configuration or try again.`)
      if (err.status === 409) checkStatus()
    } finally { setBusy('') }
  }

  return (
    <>
      <ProfileSync onEdit={onEdit} onPendingChange={setProfilePending} />
      {status?.admin === true ? <AdminMarketingWorkspace /> : null}
      <section className="card billing-panel" aria-live="polite">
        <div>
          <p className="panel-kicker">SUBSCRIPTION</p>
          <h2>{status ? (status.active ? 'Subscription active' : 'Subscription inactive') : error ? 'Billing status unavailable' : 'Checking billing status…'}</h2>
          {status?.admin ? <p>Administrative access is enabled for your verified company account. No card is required.</p> : null}
          {status && !status.active && <p>Access requires an active subscription. If you just returned from Checkout or canceled it, check your status again or retry Checkout. Payment is confirmed only when billing reports it active.</p>}
          {status?.active && !status?.admin && <p>Your subscription is active. Manage your subscription in the billing portal.</p>}
          {error && <p role="alert">{error}</p>}
          {actionError && <p role="alert">{actionError}</p>}
          {profilePending && <p>Save your pending business details before opening Checkout or the billing portal so they are not lost on redirect.</p>}
          {status?.has_customer ? (
            <div className="card-on-file" aria-live="polite">
              <strong>Card on file</strong>
              {paymentMethod?.has_card ? (
                <p>{String(paymentMethod.brand).replace(/^./, (letter) => letter.toUpperCase())} ending in {paymentMethod.last4} · Expires {String(paymentMethod.exp_month).padStart(2, '0')}/{paymentMethod.exp_year}</p>
              ) : paymentMethod?.has_card === false ? <p>No card on file yet.</p> : <p>Card details unavailable. Use the billing portal to view or update your card.</p>}
              <button className="billing-button" type="button" onClick={() => openBilling('portal')} disabled={Boolean(busy) || profilePending}>{busy === 'portal' ? 'Opening…' : paymentMethod?.has_card ? 'Change card' : 'Add card'}</button>
            </div>
          ) : null}
        </div>
        <div className="billing-actions">
          <button className="billing-button" type="button" onClick={checkStatus} disabled={Boolean(busy)}>Refresh status</button>
          {status && !status.active && <button className="billing-button" type="button" onClick={() => openBilling('checkout')} disabled={Boolean(busy) || profilePending}>{busy === 'checkout' ? 'Opening secure card setup…' : 'Add card securely'}</button>}
          {status?.has_customer && <button className="billing-button" type="button" onClick={() => openBilling('portal')} disabled={Boolean(busy) || profilePending}>{busy === 'portal' ? 'Opening…' : 'Manage billing'}</button>}
        </div>
      </section>
      {paymentPromptOpen && status?.active === false ? (
        <div className="billing-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaymentPromptOpen(false) }}>
          <section className="billing-dialog" role="dialog" aria-modal="true" aria-labelledby="billing-dialog-title">
            <button type="button" className="billing-dialog-close" aria-label="Close secure payment dialog" onClick={() => setPaymentPromptOpen(false)}>×</button>
            <p className="panel-kicker">SECURE PAYMENT SETUP</p>
            <h2 id="billing-dialog-title">Add your card to activate access</h2>
            <p>You are almost finished. Stripe will open a secure checkout page for your card details. We never see or store your full card number.</p>
            <button className="billing-button billing-dialog-action" type="button" onClick={() => { setPaymentPromptOpen(false); openBilling('checkout') }} disabled={Boolean(busy) || profilePending}>
              {busy === 'checkout' ? 'Opening secure card setup…' : 'Continue to secure card entry'}
            </button>
            <button className="text-button" type="button" onClick={() => setPaymentPromptOpen(false)}>I’ll do this later</button>
          </section>
        </div>
      ) : null}
      {status?.active === true && !status?.admin && <CustomerInbox />}
      {status?.active === true && <PortalDashboard />}
    </>
  )
}

function CustomerInbox() {
  const [preferences, setPreferences] = useState(null)
  const [payments, setPayments] = useState([])
  const [busy, setBusy] = useState(true)
  const [saving, setSaving] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.getPreferences ? api.getPreferences() : Promise.resolve({ product_updates: true, campaign_reports: true, lead_alerts: true, billing_updates: true }),
      api.paymentActivity ? api.paymentActivity() : Promise.resolve([]),
    ]).then(([nextPreferences, nextPayments]) => {
      if (!active) return
      setPreferences(nextPreferences)
      setPayments(nextPayments)
    }).catch((err) => active && setError(err.message || 'Unable to load your account activity.')).finally(() => active && setBusy(false))
    return () => { active = false }
  }, [])

  async function savePreferences() {
    setSaving(true)
    setMessage('')
    try {
      setPreferences(await api.savePreferences(preferences))
      setMessage('Email preferences saved.')
    } catch (err) { setError(err.message || 'Unable to save email preferences.') }
    finally { setSaving(false) }
  }

  async function cancelSubscription() {
    if (!window.confirm('Cancel your subscription at the end of the current billing period?')) return
    setCanceling(true)
    try {
      const result = await api.cancelSubscription()
      setMessage(result.canceled ? 'Your subscription is scheduled to cancel at the end of the billing period.' : result.message)
    } catch (err) { setError(err.message || 'Unable to cancel your subscription.') }
    finally { setCanceling(false) }
  }

  if (busy) return <section className="card portal-home"><div className="loading">Loading your account activity…</div></section>

  return (
    <section className="portal-home">
      <div className="portal-home-grid">
        <section className="card portal-section">
          <p className="panel-kicker">EMAIL PREFERENCES</p>
          <h2>How we contact you</h2>
          {preferences && Object.entries({ product_updates: 'Product updates', campaign_reports: 'Campaign reports', lead_alerts: 'Lead alerts', billing_updates: 'Billing updates' }).map(([key, label]) => (
            <label className="preference-row" key={key}><input type="checkbox" checked={Boolean(preferences[key])} onChange={(event) => setPreferences({ ...preferences, [key]: event.target.checked })} /> {label}</label>
          ))}
          <button className="billing-button" type="button" onClick={savePreferences} disabled={saving}>{saving ? 'Saving…' : 'Save preferences'}</button>
        </section>
        <section className="card portal-section">
          <p className="panel-kicker">BILLING</p>
          <h2>Payment activity</h2>
          <p className="billing-total">Total paid: {payments.length ? `${(payments.reduce((total, payment) => total + Number(payment.amount || 0), 0) / 100).toFixed(2)} ${String(payments[0].currency || 'usd').toUpperCase()}` : '0.00 USD'}</p>
          {payments.length ? <ul className="activity-list">{payments.map((payment) => <li key={payment.id}><strong>{payment.paid ? 'Paid' : payment.status || 'Payment'}</strong><span>{(payment.amount / 100).toFixed(2)} {String(payment.currency).toUpperCase()}</span>{payment.url ? <a href={payment.url} target="_blank" rel="noreferrer">Receipt</a> : null}</li>)}</ul> : <p>No payment activity is available yet.</p>}
          <button className="billing-button danger-button" type="button" onClick={cancelSubscription} disabled={canceling}>{canceling ? 'Canceling…' : 'Cancel subscription'}</button>
        </section>
      </div>
      <section className="card portal-section"><p className="panel-kicker">EMAIL-FIRST SUPPORT</p><h2>Your email is the support inbox</h2><p>We will communicate with you by email. Reply to our messages to ask about campaigns, leads, billing, or your account. Your conversation record is retained securely for our support agent.</p></section>
      {message && <p className="signup-status" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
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
    return VALID_PAGES.includes(hashPage) ? hashPage : api.usesCognito && api.getToken() ? 'portal' : 'signup'
  })
  const [isAuthed, setIsAuthed] = useState(Boolean(api.usesCognito && api.getToken()))
  const [accountEmail, setAccountEmail] = useState(() => readDraft()?.email || '')
  const [introPlaying, setIntroPlaying] = useState(false)
  const isLoginScreen = activePage === 'access' || activePage === 'login' || activePage === 'verify' || (activePage === 'portal' && !isAuthed)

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

  function showLogin(email) { setAccountEmail(email || ''); setActivePage('login') }
  function showVerify(email) { setAccountEmail(email || ''); setActivePage('verify') }

  return (
    <div className={isLoginScreen ? 'page page-login' : activePage === 'signup' ? 'page page-signup' : 'page'}>
      {activePage !== 'access' && activePage !== 'login' && activePage !== 'signup' && activePage !== 'verify' && activePage !== 'portal' && <SiteHeader activePage={activePage} onNavigate={setActivePage} isAuthed={isAuthed} />}

      {activePage === 'access' ? <AccessPage onNavigate={setActivePage} isAuthed={isAuthed} /> : null}
      {activePage === 'signup' ? <SignupPage onBack={() => setActivePage(isAuthed ? 'portal' : 'access')} onVerify={showVerify} onLogin={showLogin} isAuthed={isAuthed} onResume={() => setActivePage('portal')} /> : null}
      {activePage === 'verify' ? <VerifyPage initialEmail={accountEmail} onLogin={showLogin} onBack={() => setActivePage('login')} /> : null}
      {activePage === 'login' ? (
        <LoginPage
          onSuccess={handleLoginSuccess}
          onBack={() => setActivePage('access')}
          onVerify={showVerify}
          initialEmail={accountEmail}
        />
      ) : null}
      {activePage === 'portal' ? (
        isAuthed ? (
          <PortalAccess onEdit={() => setActivePage('signup')} />
        ) : (
          <LoginPage
            onSuccess={handleLoginSuccess}
            onBack={() => setActivePage('access')}
            onVerify={showVerify}
            initialEmail={accountEmail}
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
