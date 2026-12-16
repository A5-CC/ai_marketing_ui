export const emptyDraft = { email: '', business_name: '', website_url: '', product_url: '', description: '' }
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
  const { business_name, website_url, product_url, description } = draft
  return { business_name, website_url, product_url, description }
}

export function sameEmail(a, b) {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase())
}