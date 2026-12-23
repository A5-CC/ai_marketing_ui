import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import logo from '../assets/atom5.png'
import { clearDraft, clearPendingCard, isCompleteDraft, profileFromDraft, readDraft, readPendingCard, sameEmail } from '../onboarding'
import CustomerPortal, { CUSTOMER_TABS } from './CustomerPortal'
import StaffPortal, { STAFF_TABS } from './StaffPortal'
import { storeCard } from './storeCard'

// Finish what sign-up started: nothing can be saved until the email is verified and the person logs in.
async function finishSignup(account) {
  const problems = []
  const draft = readDraft()
  if (draft && sameEmail(draft.email, account.email) && isCompleteDraft(draft)) {
    try {
      await api.saveProfile(profileFromDraft(draft))
      clearDraft()
    } catch (err) { problems.push(`Your business details were not saved: ${err.message}`) }
  }
  if (draft && !sameEmail(draft.email, account.email)) problems.push(`This browser tab holds sign-up details for ${draft.email}. They were not sent to this account.`)
  const card = readPendingCard()
  if (card && sameEmail(card.email, account.email)) {
    try {
      await storeCard(card.id)
      clearPendingCard()
    } catch (err) {
      // A refused card will never work, so do not keep offering it.
      if (err.status === 402 || err.status === 422) clearPendingCard()
      problems.push(`Your card was not saved: ${err.message}`)
    }
  }
  return problems
}

export default function Portal({ onLogOut }) {
  const [account, setAccount] = useState(null)
  const [tab, setTab] = useState('')
  const [error, setError] = useState('')
  const [problems, setProblems] = useState([])
  const loading = useRef(false)

  async function load() {
    if (loading.current) return
    loading.current = true
    setError('')
    try {
      let result = await api.account()
      if (result.role === 'customer' && (readDraft() || readPendingCard())) {
        setProblems(await finishSignup(result))
        result = await api.account()
      }
      setAccount(result)
    } catch (err) {
      setError(err.message || 'We could not load your account.')
    } finally { loading.current = false }
  }

  useEffect(() => { load() }, [])

  const tabs = !account ? [] : account.role === 'admin' ? STAFF_TABS : account.profile ? CUSTOMER_TABS : []
  const current = tabs.some(([key]) => key === tab) ? tab : tabs[0]?.[0]

  return (
    <>
      <header className="site-header">
        <img className="site-logo" src={logo} alt="Atom 5" />
        <nav className="site-nav" aria-label="Portal">
          {tabs.map(([key, label]) => <button key={key} type="button" className={key === current ? 'nav-item active' : 'nav-item'} aria-current={key === current ? 'page' : undefined} onClick={() => setTab(key)}>{label}</button>)}
          <button type="button" className="solid-button" onClick={() => onLogOut()}>Log out</button>
        </nav>
      </header>
      <main className="portal">
        {error && <section className="card"><p role="alert">{error}</p><button type="button" className="outline-button" onClick={load}>Try again</button></section>}
        {!account && !error && <p className="loading" role="status">Loading your account…</p>}
        {problems.map((problem) => <p className="form-error" role="alert" key={problem}>{problem}</p>)}
        {account?.role === 'admin' && <StaffPortal tab={current} />}
        {account?.role === 'customer' && <CustomerPortal tab={current} account={account} onChange={setAccount} onLogOut={onLogOut} />}
      </main>
    </>
  )
}
