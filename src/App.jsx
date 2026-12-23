import { useEffect, useState } from 'react'
import { api } from './api'
import BusinessFields from './BusinessFields'
import CardDialog, { cardEntryEnabled, StripeMark } from './CardEntry'
import { clearPendingCard, emptyDraft, isCompanyEmail, passwordError, readDraft, readPendingCard, sameEmail, writeDraft, writePendingCard } from './onboarding'
import Portal from './portal/Portal'

const VALID_PAGES = ['access', 'signup', 'login', 'verify', 'portal']
const REMAS_LOGO_URL = 'https://a5-rd.github.io/remas_ui/logo.png'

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
        {!api.usesCognito ? <div className="error" role="alert">Cognito is not configured. Login is unavailable. Configure a public Cognito app client and rebuild.</div> : null}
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

function SignupPage({ onBack, onVerify, onLogin }) {
  const [formData, setFormData] = useState(() => readDraft() || { ...emptyDraft })
  const [card, setCard] = useState(() => {
    const saved = readPendingCard()
    return saved && sameEmail(saved.email, readDraft()?.email) ? saved : null
  })
  const [cardOpen, setCardOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [status, setStatus] = useState('')
  const [storageWarning, setStorageWarning] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const needsCard = !isCompanyEmail(formData.email)

  function updateField(key, value) {
    const next = { ...formData, [key]: value }
    setFormData(next)
    if (!writeDraft(next)) setStorageWarning('Your business details are kept only while this page remains open because session storage is unavailable. Do not refresh or leave this tab before they are saved.')
    else setStorageWarning('')
  }

  async function submit(event) {
    event.preventDefault()
    setStatus('')
    const validation = passwordError(password, confirmation)
    if (validation) { setStatus(validation); return }
    if (needsCard && cardEntryEnabled && !card) { setStatus('Add your card to finish signing up.'); return }
    try {
      setSubmitting(true)
      const result = await api.signup(formData.email, password)
      if (needsCard && card) writePendingCard({ ...card, email: formData.email.trim() })
      else clearPendingCard()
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
          <h1>Tell us about your business</h1>
          <p className="signup-login">Already have an account? <button type="button" className="link-button" onClick={() => onLogin(formData.email)}>Log in</button></p>
          {!api.usesCognito && <div className="error" role="alert">Cognito is not configured. Signup is unavailable until a public app client is configured and the frontend is rebuilt.</div>}
          <form className="signup-form" onSubmit={submit}>
            <label>
              Email address
              <input required type="email" autoComplete="email" value={formData.email} onChange={(event) => updateField('email', event.target.value)} placeholder="you@yourbusiness.com" />
            </label>
            <BusinessFields values={formData} onChange={updateField} />
            <label>Password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={12} required /></label>
            <p className="fine-print">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
            {needsCard && (
              <fieldset className="form-section">
                <legend>Credit or debit card</legend>
                {cardEntryEnabled ? (
                  <div className="card-row">
                    <span>{card ? <><strong className="card-brand">{card.brand}</strong> ending in {card.last4}</> : 'No card added yet'}</span>
                    <button type="button" className="outline-button" onClick={() => setCardOpen(true)}>{card ? 'Change card' : 'Add card'}</button>
                  </div>
                ) : <p>Card entry is not available yet. You can add your card after you log in.</p>}
                <p className="fine-print">Signing up is free. You pay per lead. We send you your price first, and nothing is charged until you accept it.</p>
                <StripeMark />
              </fieldset>
            )}
            {storageWarning && <p className="signup-status" role="alert">{storageWarning}</p>}
            {status && <p className="signup-status" role="alert">{status}</p>}
            <button className="signup-submit-button" type="submit" disabled={submitting || !api.usesCognito}>{submitting ? 'Submitting…' : 'Submit'}</button>
          </form>
        </div>
      </section>
      {cardOpen && (
        <CardDialog
          billingDetails={{ name: formData.business_name.trim() || undefined, email: formData.email.trim() || undefined }}
          onCard={(added) => { setCard(added); setCardOpen(false); setStatus('') }}
          onClose={() => setCardOpen(false)}
        />
      )}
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

export default function App() {
  const [activePage, setActivePage] = useState(() => {
    const hashPage = window.location.hash.replace('#', '')
    return VALID_PAGES.includes(hashPage) ? hashPage : api.usesCognito && api.getToken() ? 'portal' : 'signup'
  })
  const [isAuthed, setIsAuthed] = useState(Boolean(api.usesCognito && api.getToken()))
  const [accountEmail, setAccountEmail] = useState(() => readDraft()?.email || '')
  const [introPlaying, setIntroPlaying] = useState(false)
  const inPortal = activePage === 'portal' && isAuthed
  const isLoginScreen = !inPortal && activePage !== 'signup'

  useEffect(() => {
    if (window.location.hash.replace('#', '') !== activePage) window.history.replaceState(null, '', `#${activePage}`)
  }, [activePage])

  useEffect(() => {
    function onHashChange() {
      const hashPage = window.location.hash.replace('#', '')
      if (VALID_PAGES.includes(hashPage)) setActivePage(hashPage)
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
  function logOut(nextPage = 'login') {
    api.logout()
    setIsAuthed(false)
    setActivePage(nextPage)
  }

  return (
    <div className={isLoginScreen ? 'page page-login' : activePage === 'signup' ? 'page page-signup' : 'page'}>
      {activePage === 'access' && <AccessPage onNavigate={setActivePage} isAuthed={isAuthed} />}
      {activePage === 'signup' && <SignupPage onBack={() => setActivePage(isAuthed ? 'portal' : 'access')} onVerify={showVerify} onLogin={showLogin} />}
      {activePage === 'verify' && <VerifyPage initialEmail={accountEmail} onLogin={showLogin} onBack={() => setActivePage('login')} />}
      {(activePage === 'login' || (activePage === 'portal' && !isAuthed)) && (
        <LoginPage onSuccess={handleLoginSuccess} onBack={() => setActivePage('access')} onVerify={showVerify} initialEmail={accountEmail} />
      )}
      {inPortal && <Portal onLogOut={logOut} />}
      {introPlaying && <IntroSplash />}
    </div>
  )
}
