export const emptyDraft = { email: '', business_name: '', website_url: '', product_url: '', description: '', place_id: '', location: '', service_reach: '', limitations: '' }
const draftKey = 'dpm_signup_business_draft'
let memoryDraft = null

export function passwordError(password, confirmation) {
  if (password !== confirmation) return 'Passwords do not match.'
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9\s]/.test(password)) {
    return 'Use at least 12 characters with uppercase, lowercase, a number, and a symbol.'
  }
  return ''
}

export function readDraft() {
  if (memoryDraft) return { ...memoryDraft }
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(draftKey))
    if (saved && typeof saved === 'object') {
      memoryDraft = Object.fromEntries(Object.keys(emptyDraft).map((key) => [key, typeof saved[key] === 'string' ? saved[key] : '']))
      return { ...memoryDraft }
    }
  } catch { /* Storage may be unavailable. */ }
  return null
}

export function writeDraft(draft) {
  memoryDraft = Object.fromEntries(Object.keys(emptyDraft).map((key) => [key, draft[key] || '']))
  try {
    window.sessionStorage.setItem(draftKey, JSON.stringify(memoryDraft))
    return true
  } catch { return false }
}

export function clearDraft() {
  memoryDraft = null
  try { window.sessionStorage.removeItem(draftKey) } catch { /* Already unavailable. */ }
}

export function profileFromDraft(draft) {
  const { email, ...profile } = { ...emptyDraft, ...draft }
  return Object.fromEntries(Object.keys(emptyDraft).filter((key) => key !== 'email').map((key) => [key, profile[key]]))
}

export function isCompleteDraft(draft) {
  return ['business_name', 'website_url', 'product_url', 'description', 'place_id', 'service_reach'].every((key) => draft[key]?.trim())
}

export function sameEmail(a, b) {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase())
}

const cardKey = 'dpm_signup_card'
let memoryCard = null

// Holds Stripe's reference to the card (pm_...) plus its brand and last four digits, never the number.
export function readPendingCard() {
  if (memoryCard) return memoryCard
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(cardKey))
    if (typeof saved?.id === 'string' && typeof saved?.email === 'string') memoryCard = saved
  } catch { /* Storage may be unavailable. */ }
  return memoryCard
}

export function writePendingCard(card) {
  memoryCard = card
  try { window.sessionStorage.setItem(cardKey, JSON.stringify(card)) } catch { /* Kept in memory. */ }
}

export function clearPendingCard() {
  memoryCard = null
  try { window.sessionStorage.removeItem(cardKey) } catch { /* Already unavailable. */ }
}

// Display only: the server decides who is an administrator from the verified email.
export function isCompanyEmail(email) {
  return email.trim().toLowerCase().endsWith('@atom5engineering.com')
}
