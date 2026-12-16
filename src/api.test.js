// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('@aws-sdk/client-cognito-identity-provider', () => {
  class CognitoIdentityProviderClient { send = mocks.send }
  class SignUpCommand { constructor(input) { this.input = input } }
  class ConfirmSignUpCommand { constructor(input) { this.input = input } }
  class ResendConfirmationCodeCommand { constructor(input) { this.input = input } }
  class InitiateAuthCommand { constructor(input) { this.input = input } }
  class RespondToAuthChallengeCommand { constructor(input) { this.input = input } }
  class ForgotPasswordCommand { constructor(input) { this.input = input } }
  class ConfirmForgotPasswordCommand { constructor(input) { this.input = input } }
  return { CognitoIdentityProviderClient, SignUpCommand, ConfirmSignUpCommand, ResendConfirmationCodeCommand, InitiateAuthCommand, RespondToAuthChallengeCommand, ForgotPasswordCommand, ConfirmForgotPasswordCommand }
})

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  window.sessionStorage.clear()
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() } })
  vi.stubEnv('VITE_COGNITO_USER_POOL_CLIENT_ID', 'public-client')
  vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it('sends signup and verification directly to Cognito without storing the password', async () => {
  const { api } = await import('./api')
  mocks.send.mockResolvedValue({})
  await api.signup(' owner@example.com ', 'SecretPassword1!')
  await api.confirmSignup('owner@example.com', ' 123456 ')
  await api.resendConfirmation('owner@example.com')
  const commands = mocks.send.mock.calls.map(([command]) => command)
  expect(commands.map((command) => command.constructor.name)).toEqual(['SignUpCommand', 'ConfirmSignUpCommand', 'ResendConfirmationCodeCommand'])
  expect(commands[0].input).toEqual({ ClientId: 'public-client', Username: 'owner@example.com', Password: 'SecretPassword1!', UserAttributes: [{ Name: 'email', Value: 'owner@example.com' }] })
  expect(commands[1].input.ConfirmationCode).toBe('123456')
  expect(JSON.stringify(window.sessionStorage)).not.toContain('SecretPassword1!')
  expect(JSON.stringify(window.localStorage)).not.toContain('SecretPassword1!')
})

it('sends the ID token and exact profile body to authenticated endpoints', async () => {
  const { api } = await import('./api')
  const token = `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, email: 'owner@example.com' }))}.x`
  mocks.send.mockResolvedValue({ AuthenticationResult: { IdToken: token } })
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ active: false, has_customer: false }) })
  vi.stubGlobal('fetch', fetchMock)
  await api.login('owner@example.com', 'SecretPassword1!')
  const profile = { business_name: 'Acme', website_url: 'https://example.com', product_url: 'https://example.com/p', description: 'Details' }
  await api.saveProfile(profile)
  await api.billingStatus()
  await api.checkout()
  await api.billingPortal()
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://api.example.com/api/v1/customer/profile', 'https://api.example.com/api/v1/billing/status',
    'https://api.example.com/api/v1/billing/checkout', 'https://api.example.com/api/v1/billing/portal'
  ])
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'PUT', body: JSON.stringify(profile), cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
  expect(fetchMock.mock.calls[2][1].method).toBe('POST')
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('SecretPassword1!')
  api.logout()
  await expect(api.billingStatus()).rejects.toThrow(/session has expired/)
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

it('disables legacy login when the Cognito client is missing', async () => {
  vi.stubEnv('VITE_COGNITO_USER_POOL_CLIENT_ID', '')
  const { api } = await import('./api')
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  expect(api.usesCognito).toBe(false)
  await expect(api.login('owner@example.com', 'SecretPassword1!')).rejects.toThrow(/Cognito is not configured/)
  expect(fetchMock).not.toHaveBeenCalled()
})