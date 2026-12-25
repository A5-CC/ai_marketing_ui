// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('@aws-sdk/client-cognito-identity-provider', () => {
  const command = (name) => ({ [name]: class { constructor(input) { this.input = input } } })[name]
  const names = ['SignUp', 'ConfirmSignUp', 'ResendConfirmationCode', 'InitiateAuth', 'RespondToAuthChallenge', 'ForgotPassword', 'ConfirmForgotPassword',
    'ChangePassword', 'UpdateUserAttributes', 'VerifyUserAttribute', 'DeleteUser'].map((name) => `${name}Command`)
  return { CognitoIdentityProviderClient: class { send = mocks.send }, ...Object.fromEntries(names.map((name) => [name, command(name)])) }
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
  mocks.send.mockRejectedValue(Object.assign(new Error('Request not allowed due to WAF block.'), { name: 'ForbiddenException' }))
  await expect(api.signup('owner@example.com', 'SecretPassword1!')).rejects.toThrow(/wait a minute/)
})

it('asks for a month of ads with the price, the budget and the product', async () => {
  const { api } = await import('./api')
  mocks.send.mockResolvedValue({ AuthenticationResult: { IdToken: `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.x` } })
  await api.login('me@example.com', 'x')
  const fetch = vi.fn(async () => new Response('{}'))
  vi.stubGlobal('fetch', fetch)
  await api.earnings(1900, 1000, 'planner-1')
  expect(fetch.mock.lastCall[0]).toBe('https://api.example.com/api/v1/admin/earnings?price_cents=1900&daily_ads_cents=1000&product_id=planner-1')
})

it('sends the ID token and exact sign-up body to authenticated endpoints', async () => {
  const { api } = await import('./api')
  const token = `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, email: 'owner@example.com' }))}.x`
  mocks.send.mockResolvedValue({ AuthenticationResult: { IdToken: token, AccessToken: 'access' } })
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
  vi.stubGlobal('fetch', fetchMock)
  await api.login('owner@example.com', 'SecretPassword1!')
  const business = { business_name: 'Acme', website_url: 'https://example.com' }
  const offering = { name: 'Tap repair', product_url: 'https://example.com/p', description: 'Details', place_id: 'p1', service_reach: '25' }
  await api.finishSignup({ ...business, offering: { ...offering, location: 'Austin, TX' } })
  await api.closeAccount()
  expect(fetchMock.mock.calls.map(([url, options]) => [options.method, url])).toEqual([
    ['POST', 'https://api.example.com/api/v1/account/signup'], ['POST', 'https://api.example.com/api/v1/account/close']
  ])
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ body: JSON.stringify({ ...business, offering }), cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
  await api.changePassword('SecretPassword1!', 'NewPassword12!')
  expect(mocks.send.mock.lastCall[0].input).toEqual({ AccessToken: 'access', PreviousPassword: 'SecretPassword1!', ProposedPassword: 'NewPassword12!' })
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('SecretPassword1!')
  api.logout()
  await expect(api.account()).rejects.toThrow(/session has expired/)
  expect(() => api.deleteLogin()).toThrow(/log in again/)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('fetches private pictures and downloads with the login', async () => {
  const { api } = await import('./api')
  const token = `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.x`
  mocks.send.mockResolvedValue({ AuthenticationResult: { IdToken: token, AccessToken: 'access' } })
  await api.login('me@example.com', 'SecretPassword1!')
  const file = new Blob(['picture'])
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, blob: async () => file }).mockResolvedValueOnce({ ok: false, status: 404, text: async () => '{"detail": "There is no such picture yet"}' })
  vi.stubGlobal('fetch', fetchMock)
  expect(await api.productFile('planner-1', 'pictures/cover?cover=1')).toBe(file)
  expect(fetchMock.mock.calls[0]).toMatchObject(['https://api.example.com/api/v1/admin/products/planner-1/pictures/cover?cover=1', { headers: { Authorization: `Bearer ${token}` } }])
  await expect(api.productFile('planner-1', 'pictures/page-9')).rejects.toThrow('There is no such picture yet')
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
