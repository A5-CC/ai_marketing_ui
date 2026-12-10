import {
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand
} from '@aws-sdk/client-cognito-identity-provider'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://sutdy7lh5e.execute-api.us-east-2.amazonaws.com'
const COGNITO_REGION = import.meta.env.VITE_COGNITO_REGION || 'us-east-2'
const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID || ''
const cognito = new CognitoIdentityProviderClient({ region: COGNITO_REGION })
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

let authToken = ''
try {
  authToken = tokenStorage?.getItem(tokenStorageKey) || ''
} catch {
  // Continue with an in-memory session if browser storage is unavailable.
}

function buildAuthHeaders() {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {}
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

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
      ...(options.headers || {})
    },
    ...options
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`${res.status}: ${text || 'Request failed'}`)
  }

  return res.json()
}

export const api = {
  usesCognito: Boolean(COGNITO_CLIENT_ID),
  login: async (email, password) => {
    if (COGNITO_CLIENT_ID) {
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
      setAuthToken(token)
      return { access_token: token }
    }

    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password })
    })
    setAuthToken(data.access_token)
    return data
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
    setAuthToken(token)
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
  getGraph: (limit = 12) => request(`/api/v1/dashboard/graph?limit=${limit}`),
  getIdeas: (query = '', limit = 25) =>
    request(`/api/v1/ideas?query=${encodeURIComponent(query)}&limit=${limit}`),
  getIdeaById: (ideaId) => request(`/api/v1/ideas/${ideaId}`),
  searchMarket: (query, maxResults = 10) =>
    request('/api/v1/search', {
      method: 'POST',
      body: JSON.stringify({ query, max_results: maxResults })
    }),
  createSignupSetupIntent: () =>
    request('/api/v1/billing/setup-intent', {
      method: 'POST',
      body: JSON.stringify({})
    }),
  signupBusiness: (payload) =>
    request('/api/v1/clients/signup', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  logout: () => setAuthToken(''),
  getToken: () => getAuthToken()
}

export { API_BASE_URL }
