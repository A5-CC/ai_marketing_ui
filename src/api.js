import {
  ChangePasswordCommand,
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ConfirmSignUpCommand,
  DeleteUserCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  RespondToAuthChallengeCommand,
  SignUpCommand,
  UpdateUserAttributesCommand,
  VerifyUserAttributeCommand
} from '@aws-sdk/client-cognito-identity-provider'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://sutdy7lh5e.execute-api.us-east-2.amazonaws.com'
const COGNITO_REGION = import.meta.env.VITE_COGNITO_REGION || 'us-east-2'
const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID || ''
const client = new CognitoIdentityProviderClient({ region: COGNITO_REGION })
const cognito = {
  async send(command) {
    try { return await client.send(command) } catch (error) {
      if (error.name === 'ForbiddenException') throw new Error('Too many tries. Please wait a minute, then try again.')
      throw error
    }
  }
}
const tokenStorageKey = COGNITO_CLIENT_ID ? 'dpm_cognito_id_token' : 'dpm_access_token'
const tokenStorage = (() => {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
})()

try {
  // Remove the old shared token so it cannot collide with this tab's session.
  window.localStorage.removeItem(tokenStorageKey)
} catch {
  // Storage may be disabled or full; authentication still works in memory.
}

// Cognito's access token lets a signed-in user change their own password and email, or delete their login.
const accessStorageKey = 'dpm_cognito_access_token'
let accessToken = ''
try { accessToken = tokenStorage?.getItem(accessStorageKey) || '' } catch { /* In-memory only. */ }

function setSession(result) {
  setAuthToken(result.IdToken)
  accessToken = result.AccessToken || ''
  try { tokenStorage?.setItem(accessStorageKey, accessToken) } catch { /* In-memory only. */ }
}

function requireAccessToken() {
  if (!getAuthToken() || !accessToken) throw new Error('Please log out and log in again first.')
  return accessToken
}

let authToken = ''
try {
  authToken = tokenStorage?.getItem(tokenStorageKey) || ''
} catch {
  // Continue with an in-memory session if browser storage is unavailable.
}

function buildAuthHeaders() {
  const token = getAuthToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function setAuthToken(token) {
  authToken = token || ''
  try {
    if (authToken) {
      tokenStorage?.setItem(tokenStorageKey, authToken)
    } else {
      tokenStorage?.removeItem(tokenStorageKey)
    }
  } catch {
    // Keep the token in memory so storage quota errors do not block sign-in.
  }
}

function getAuthToken() {
  if (COGNITO_CLIENT_ID && authToken) {
    try {
      const payload = JSON.parse(atob(authToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) {
        setAuthToken('')
      }
    } catch {
      setAuthToken('')
    }
  }
  return authToken
}

async function answer(path, options = {}) {
  if (!getAuthToken()) throw new Error('Your session has expired. Log out and sign in again.')
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
      ...(options.headers || {})
    }
  })

  if (!res.ok) {
    const text = await res.text()
    let detail = ''
    try { detail = JSON.parse(text).detail } catch { /* Non-JSON response. */ }
    const error = new Error(typeof detail === 'string' ? detail : `Request failed (${res.status}).`)
    error.status = res.status
    throw error
  }
  return res
}

const request = async (path, options) => (await answer(path, options)).json()

function send(method, path, body) {
  return request(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
}

// The server works out the location from place_id, so the text shown on screen is not sent.
function withoutLocation({ location, ...offering }) { return offering }

export const api = {
  usesCognito: Boolean(COGNITO_CLIENT_ID),
  signup: (email, password) => {
    requireCognito()
    return cognito.send(new SignUpCommand({
      ClientId: COGNITO_CLIENT_ID,
      Username: email.trim(),
      Password: password,
      UserAttributes: [{ Name: 'email', Value: email.trim() }]
    }))
  },
  confirmSignup: (email, code) => {
    requireCognito()
    return cognito.send(new ConfirmSignUpCommand({ ClientId: COGNITO_CLIENT_ID, Username: email.trim(), ConfirmationCode: code.trim() }))
  },
  resendConfirmation: (email) => {
    requireCognito()
    return cognito.send(new ResendConfirmationCodeCommand({ ClientId: COGNITO_CLIENT_ID, Username: email.trim() }))
  },
  login: async (email, password) => {
    requireCognito()
    const result = await cognito.send(new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: COGNITO_CLIENT_ID,
      AuthParameters: { USERNAME: email.trim(), PASSWORD: password }
    }))

    if (result.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
      return { challengeName: result.ChallengeName, session: result.Session }
    }

    const token = result.AuthenticationResult?.IdToken
    if (!token) throw new Error('Sign-in did not return an ID token.')
    setSession(result.AuthenticationResult)
    return { access_token: token }
  },
  completeNewPassword: async (email, newPassword, session) => {
    const result = await cognito.send(new RespondToAuthChallengeCommand({
      ChallengeName: 'NEW_PASSWORD_REQUIRED',
      ClientId: COGNITO_CLIENT_ID,
      Session: session,
      ChallengeResponses: { USERNAME: email.trim(), NEW_PASSWORD: newPassword }
    }))
    const token = result.AuthenticationResult?.IdToken
    if (!token) throw new Error('Password was updated but sign-in could not be completed.')
    setSession(result.AuthenticationResult)
    return { access_token: token }
  },
  forgotPassword: (email) => cognito.send(new ForgotPasswordCommand({
    ClientId: COGNITO_CLIENT_ID,
    Username: email.trim()
  })),
  confirmPasswordReset: (email, code, newPassword) => cognito.send(new ConfirmForgotPasswordCommand({
    ClientId: COGNITO_CLIENT_ID,
    Username: email.trim(),
    ConfirmationCode: code.trim(),
    Password: newPassword
  })),
  // Works without a login, because sign-up comes first.
  searchPlaces: async (text) => {
    const res = await fetch(`${API_BASE_URL}/api/v1/places?q=${encodeURIComponent(text)}`).catch(() => null)
    if (!res?.ok) throw new Error(res?.status === 429 ? 'Too many address searches. Please wait a minute and try again.' : 'Address search is not available right now. Please try again soon.')
    return res.json()
  },
  account: () => request('/api/v1/account'),
  finishSignup: ({ offering, ...business }) => send('POST', '/api/v1/account/signup', { ...business, offering: withoutLocation(offering) }),
  saveProfile: (business) => send('PUT', '/api/v1/account/profile', business),
  addOffering: (offering) => send('POST', '/api/v1/account/offerings', withoutLocation(offering)),
  saveOffering: (id, offering) => send('PUT', `/api/v1/account/offerings/${id}`, withoutLocation(offering)),
  savePreferences: (preferences) => send('PUT', '/api/v1/account/preferences', preferences),
  requestExtraEmail: (email) => send('POST', '/api/v1/account/emails', { email }),
  confirmExtraEmail: (email, code) => send('POST', '/api/v1/account/emails/confirm', { email, code }),
  removeExtraEmail: (email) => send('POST', '/api/v1/account/emails/remove', { email }),
  discontinue: () => send('POST', '/api/v1/account/discontinue'),
  resume: () => send('POST', '/api/v1/account/resume'),
  closeAccount: () => send('POST', '/api/v1/account/close', { confirm: 'DELETE' }),
  acceptPrice: (offeringId, cents) => send('POST', `/api/v1/account/offerings/${offeringId}/price/accept`, { amount_cents: cents }),
  card: () => request('/api/v1/account/card'),
  saveCard: (paymentMethodId) => send('PUT', '/api/v1/account/card', { payment_method_id: paymentMethodId }),
  confirmCard: (setupIntentId) => send('POST', '/api/v1/account/card/confirm', { setup_intent_id: setupIntentId }),
  leads: () => request('/api/v1/account/leads'),
  changePassword: (current, next) => cognito.send(new ChangePasswordCommand({ AccessToken: requireAccessToken(), PreviousPassword: current, ProposedPassword: next })),
  changeLoginEmail: (email) => cognito.send(new UpdateUserAttributesCommand({ AccessToken: requireAccessToken(), UserAttributes: [{ Name: 'email', Value: email.trim() }] })),
  confirmLoginEmail: (code) => cognito.send(new VerifyUserAttributeCommand({ AccessToken: requireAccessToken(), AttributeName: 'email', Code: code.trim() })),
  deleteLogin: () => cognito.send(new DeleteUserCommand({ AccessToken: requireAccessToken() })),
  customers: () => request('/api/v1/admin/customers'),
  leadMarketRates: () => request('/api/v1/admin/lead-market-rates'),
  saveLeadPricing: (customerId, offeringId, inputs) => send('PUT', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/pricing`, inputs),
  setLeadPrice: (customerId, offeringId, cents) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/price`, { amount_cents: cents }),
  createForm: (customerId, offeringId) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/forms`),
  writeAds: (customerId, offeringId) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/ads`),
  putAdsOnGoogle: (customerId, offeringId, budget) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/google`, budget),
  changeAdBudget: (customerId, offeringId, budget) => send('PUT', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/google`, budget),
  resendAds: (customerId, offeringId) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/google/ads`),
  startAds: (customerId, offeringId) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/google/start`),
  pauseAds: (customerId, offeringId) => send('POST', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/google/pause`),
  syncGoogleAds: () => send('POST', '/api/v1/admin/google-ads/sync'),
  saveAdResults: (customerId, offeringId, results) => send('PUT', `/api/v1/admin/customers/${customerId}/offerings/${offeringId}/ad-results`, results),
  adAnalytics: () => send('GET', '/api/v1/admin/analytics'),
  previewForm: (customerId, formId) => request(`/api/v1/admin/customers/${customerId}/forms/${formId}/preview`),
  publishForm: (customerId, formId, publish) => send('POST', `/api/v1/admin/customers/${customerId}/forms/${formId}/${publish ? 'publish' : 'unpublish'}`),
  reviewResponse: (customerId, responseId, approve) => send('POST', `/api/v1/admin/customers/${customerId}/responses/${responseId}/review`, { approve }),
  deliverLead: (customerId, leadId) => send('POST', `/api/v1/admin/customers/${customerId}/leads/${leadId}/deliver`),
  ideas: () => request('/api/v1/admin/ideas'),
  checkIdea: (ideaId) => send('POST', `/api/v1/admin/ideas/${ideaId}/check`),
  earnings: (priceCents, dailyCents, productId) => request(`/api/v1/admin/earnings?${new URLSearchParams({ price_cents: priceCents, daily_ads_cents: dailyCents, product_id: productId })}`),
  makeProduct: (ideaId) => send('POST', `/api/v1/admin/ideas/${ideaId}/product`),
  removeIdea: (ideaId) => send('POST', `/api/v1/admin/ideas/${ideaId}/remove`),
  restoreIdea: (ideaId) => send('POST', `/api/v1/admin/ideas/${ideaId}/restore`),
  products: () => request('/api/v1/admin/products'),
  product: (productId) => request(`/api/v1/admin/products/${productId}`),
  // The download and the pictures need the login too, so they cannot be plain links.
  productFile: async (productId, path) => (await answer(`/api/v1/admin/products/${productId}/${path}`)).blob(),
  productPage: (productId) => request(`/api/v1/admin/products/${productId}/page`),
  saveProductSales: (productId, sales) => send('PUT', `/api/v1/admin/products/${productId}/sales`, sales),
  useProductVersion: (productId, part, version) => send('PUT', `/api/v1/admin/products/${productId}/versions/${part}`, { version }),
  retryProduct: (productId) => send('POST', `/api/v1/admin/products/${productId}/retry`),
  publishProduct: (productId) => send('POST', `/api/v1/admin/products/${productId}/publish`),
  unpublishProduct: (productId) => send('POST', `/api/v1/admin/products/${productId}/unpublish`),
  removeProduct: (productId) => send('POST', `/api/v1/admin/products/${productId}/remove`),
  restoreProduct: (productId) => send('POST', `/api/v1/admin/products/${productId}/restore`),
  campaigns: () => request('/api/v1/admin/campaigns'),
  createCampaign: (productId, dailyCents) => send('POST', `/api/v1/admin/products/${productId}/campaigns`, { daily_budget_cents: dailyCents }),
  launchCampaign: (campaignId) => send('POST', `/api/v1/admin/campaigns/${campaignId}/launch`),
  syncCampaigns: () => send('POST', '/api/v1/admin/campaigns/sync'),
  stopCampaign: (campaignId) => send('POST', `/api/v1/admin/campaigns/${campaignId}/stop`),
  productChat: () => request('/api/v1/admin/chat'),
  askProductChat: (message) => send('POST', '/api/v1/admin/chat', message),
  newProductChat: () => send('POST', '/api/v1/admin/chat/new'),
  logout: () => {
    setAuthToken('')
    accessToken = ''
    try { tokenStorage?.removeItem(accessStorageKey) } catch { /* Already unavailable. */ }
  },
  getToken: () => getAuthToken(),
  getEmail: () => {
    try {
      const token = getAuthToken()
      return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''
    } catch { return '' }
  }
}

function requireCognito() {
  if (!COGNITO_CLIENT_ID) throw new Error('Cognito is not configured. Set VITE_COGNITO_USER_POOL_CLIENT_ID to a public app client ID and rebuild the frontend.')
}

export { API_BASE_URL }
