export const emptyDraft = { email: '', business_name: '', website_url: '', name: '', product_url: '', description: '', place_id: '', location: '', service_reach: '', limitations: '' }
const OFFERING_KEYS = ['name', 'product_url', 'description', 'place_id', 'location', 'service_reach', 'limitations']
const draftKey = 'dpm_signup_business_draft'
const cardKey = 'dpm_signup_card'

// Kept for this browser, not one tab, so people can confirm their email and log in from a new tab.
// One day is as long as the emailed code lasts; after that nothing is left behind on a shared computer.
const KEEP_MS = 24 * 60 * 60 * 1000
const memory = {}

function load(key) {
  if (memory[key]) return memory[key]
  try {
    const saved = JSON.parse(window.localStorage.getItem(key))
    if (saved && Date.now() - saved.saved_at < KEEP_MS) return saved.value
    window.localStorage.removeItem(key)
  } catch { /* Storage may be unavailable. */ }
  return null
}

function store(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ saved_at: Date.now(), value }))
    // A copy in memory would go stale when another tab finishes the sign-up.
    delete memory[key]
    return true
  } catch {
    memory[key] = value
    return false
  }
}

function forget(key) {
  delete memory[key]
  try { window.localStorage.removeItem(key) } catch { /* Already unavailable. */ }
}

export function passwordError(password, confirmation) {
  if (password !== confirmation) return 'Passwords do not match.'
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9\s]/.test(password)) {
    return 'Use at least 12 characters with uppercase, lowercase, a number, and a symbol.'
  }
  return ''
}

export function readDraft() {
  const saved = load(draftKey)
  return saved && Object.fromEntries(Object.keys(emptyDraft).map((key) => [key, typeof saved[key] === 'string' ? saved[key] : '']))
}

export function writeDraft(draft) {
  return store(draftKey, Object.fromEntries(Object.keys(emptyDraft).map((key) => [key, draft[key] || ''])))
}

export function clearDraft() { forget(draftKey) }

const pick = (keys, values) => Object.fromEntries(keys.map((key) => [key, values?.[key] || '']))

export function businessFrom(values) { return pick(['business_name', 'website_url'], values) }

export function offeringFrom(values) { return pick(OFFERING_KEYS, values) }

export function signupFrom(values) { return { ...businessFrom(values), offering: offeringFrom(values) } }

export function isCompleteDraft(draft) {
  return ['business_name', 'website_url', 'name', 'product_url', 'description', 'place_id', 'service_reach'].every((key) => draft[key]?.trim())
}

export function sameEmail(a, b) {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase())
}

// Holds Stripe's reference to the card (pm_...) plus its brand and last four digits, never the number.
export function readPendingCard() {
  const saved = load(cardKey)
  return typeof saved?.id === 'string' && typeof saved?.email === 'string' ? saved : null
}

export function writePendingCard(card) { store(cardKey, card) }

export function clearPendingCard() { forget(cardKey) }

// Display only: the server decides who is an administrator from the verified email.
export function isCompanyEmail(email) {
  return email.trim().toLowerCase().endsWith('@atom5engineering.com')
}
