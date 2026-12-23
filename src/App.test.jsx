// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { clearDraft, clearPendingCard, readDraft, readPendingCard, writeDraft, writePendingCard } from './onboarding'

const mockApi = vi.hoisted(() => {
  const names = ['getToken', 'getEmail', 'signup', 'confirmSignup', 'resendConfirmation', 'login', 'completeNewPassword', 'forgotPassword', 'confirmPasswordReset', 'logout',
    'account', 'saveProfile', 'searchPlaces', 'card', 'saveCard', 'confirmCard', 'leads', 'acceptPrice', 'closeAccount', 'deleteLogin', 'discontinue', 'resume',
    'customers', 'leadMarketRates', 'saveLeadPricing', 'setLeadPrice', 'adminProducts', 'adminCampaigns', 'saveProductSales', 'getIdeas', 'getIdeaById', 'searchMarket']
  return { usesCognito: true, ...Object.fromEntries(names.map((name) => [name, vi.fn()])) }
})
vi.mock('./api', () => ({ api: mockApi, API_BASE_URL: 'https://api.example.com' }))
const confirmWithBank = vi.hoisted(() => vi.fn())
vi.mock('./CardEntry', () => ({
  cardEntryEnabled: true, confirmWithBank, StripeMark: () => null,
  default: ({ onCard }) => <button type="button" onClick={() => onCard({ id: 'pm_test', brand: 'visa', last4: '4242' })}>Use test card</button>
}))

const PROFILE = { business_name: 'Acme', website_url: 'https://example.com', product_url: 'https://example.com/p', description: 'Details', place_id: 'p1', location: 'Austin, TX', service_reach: '25', limitations: '' }
const CUSTOMER = {
  role: 'customer', email: 'owner@example.com', service: 'active', profile: { ...PROFILE, email: 'owner@example.com', extra_emails: [] },
  preferences: { product_updates: true, campaign_reports: true, lead_alerts: true, billing_updates: true }, price: { agreed_cents: 2500, offered_cents: null, currency: 'usd' }
}
const NO_LEADS = { leads: [], charges: { total_cents: 0, currency: 'usd', items: [] } }

// Node's own localStorage hides the browser one in tests.
const saved = {}
Object.defineProperty(window, 'localStorage', { configurable: true, value: {
  getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value }, removeItem: (key) => { delete saved[key] }
} })

beforeEach(() => {
  vi.resetAllMocks()
  clearDraft()
  clearPendingCard()
  window.location.hash = '#signup'
  mockApi.usesCognito = true
  mockApi.getToken.mockReturnValue('')
  mockApi.account.mockResolvedValue(CUSTOMER)
  mockApi.leads.mockResolvedValue(NO_LEADS)
  mockApi.getIdeas.mockResolvedValue([])
  mockApi.adminProducts.mockResolvedValue([])
  mockApi.adminCampaigns.mockResolvedValue([])
})
afterEach(cleanup)

describe('customer onboarding', () => {
  it('validates passwords and retains only business details through verification', async () => {
    const user = userEvent.setup()
    mockApi.signup.mockResolvedValue({ UserConfirmed: false })
    mockApi.confirmSignup.mockResolvedValue({})
    render(<App />)
    await user.type(screen.getByLabelText('Business name'), 'Acme')
    await user.type(screen.getByLabelText('Email address'), 'owner@example.com')
    await user.type(screen.getByLabelText('Business website'), 'https://example.com')
    await user.type(screen.getByLabelText('Product or service link to advertise'), 'https://example.com/product')
    await user.type(screen.getByLabelText('Product or service description'), 'A useful product')
    await user.type(screen.getByLabelText('Password', { exact: true }), 'ValidPassword1!')
    await user.type(screen.getByLabelText('Confirm password'), 'WrongPassword1!')
    await user.selectOptions(screen.getByLabelText('How far you work from there'), '25')
    // An address that was only typed is not accepted.
    mockApi.searchPlaces.mockResolvedValue([{ id: 'p0', label: 'Austin, MN' }, { id: 'p1', label: 'Austin, TX' }])
    await user.type(screen.getByRole('combobox', { name: 'Business address or city' }), 'Austin')
    await screen.findByRole('option', { name: 'Austin, TX' })
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.queryByRole('alert')).toBeNull()
    await user.click(screen.getByRole('combobox', { name: 'Business address or city' }))
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(screen.getByText('Address confirmed.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByRole('alert').textContent).toMatch(/do not match/)
    expect(mockApi.signup).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Confirm password'), 'ValidPassword1!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByRole('alert').textContent).toMatch(/Add your card/)
    await user.click(screen.getByRole('button', { name: 'Add card' }))
    await user.click(screen.getByRole('button', { name: 'Use test card' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeTruthy()
    expect(JSON.stringify([window.sessionStorage, saved])).not.toContain('ValidPassword1!')
    expect(readDraft()).toMatchObject({ business_name: 'Acme', place_id: 'p1', location: 'Austin, TX', service_reach: '25' })
    expect(readPendingCard()).toEqual({ id: 'pm_test', brand: 'visa', last4: '4242', email: 'owner@example.com' })
    await user.click(screen.getByRole('button', { name: 'Resend verification code' }))
    expect(mockApi.resendConfirmation).toHaveBeenCalledWith('owner@example.com')
    await user.type(screen.getByLabelText('Verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify email' }))
    expect(await screen.findByRole('heading', { name: 'Login' })).toBeTruthy()
    expect(mockApi.confirmSignup).toHaveBeenCalledWith('owner@example.com', '123456')
  })

  it('routes unconfirmed login to verification without retaining the password', async () => {
    const user = userEvent.setup()
    window.location.hash = '#login'
    mockApi.login.mockRejectedValue(Object.assign(new Error('Unconfirmed'), { name: 'UserNotConfirmedException' }))
    render(<App />)
    await user.type(screen.getByLabelText('Email address username'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password'), 'ValidPassword1!')
    await user.click(screen.getByRole('button', { name: 'Login' }))
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeTruthy()
    expect(screen.getByLabelText('Email address').value).toBe('owner@example.com')
    expect(JSON.stringify([window.sessionStorage, saved])).not.toContain('ValidPassword1!')
  })
})

describe('customer portal', () => {
  beforeEach(() => { window.location.hash = '#portal'; mockApi.getToken.mockReturnValue('token') })

  it('finishes sign-up once: saves the details, then the card, including a bank check', async () => {
    writeDraft({ ...PROFILE, email: 'owner@example.com' })
    writePendingCard({ id: 'pm_test', email: 'owner@example.com' })
    mockApi.account.mockResolvedValueOnce({ ...CUSTOMER, profile: null }).mockResolvedValue(CUSTOMER)
    mockApi.saveCard.mockResolvedValue({ status: 'requires_action', client_secret: 'secret' })
    confirmWithBank.mockResolvedValue('seti_1')
    mockApi.confirmCard.mockResolvedValue({ status: 'saved', card: {} })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Your leads' })).toBeTruthy()
    expect(mockApi.saveProfile.mock.calls).toEqual([[PROFILE]])
    expect(mockApi.saveCard.mock.calls).toEqual([['pm_test']])
    expect(mockApi.confirmCard).toHaveBeenCalledWith('seti_1')
    expect([readDraft(), readPendingCard()]).toEqual([null, null])
  })

  it('never sends one person’s sign-up details or card to another account', async () => {
    writeDraft({ ...PROFILE, email: 'other@example.com' })
    writePendingCard({ id: 'pm_other', email: 'other@example.com' })
    render(<App />)
    expect(await screen.findByText(/were not sent to this account/)).toBeTruthy()
    expect(mockApi.saveProfile).not.toHaveBeenCalled()
    expect(mockApi.saveCard).not.toHaveBeenCalled()
  })

  it('remembers the sign-up in a new tab for a day, and drops it once another tab finishes', async () => {
    writeDraft({ ...PROFILE, email: 'owner@example.com' })
    writePendingCard({ id: 'pm_test', email: 'owner@example.com' })
    window.sessionStorage.clear()
    vi.resetModules()
    const newTab = await import('./onboarding')
    expect([newTab.readDraft().business_name, newTab.readPendingCard().id]).toEqual(['Acme', 'pm_test'])
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000)
    expect([newTab.readDraft(), newTab.readPendingCard()]).toEqual([null, null])
    vi.restoreAllMocks()
    writePendingCard({ id: 'pm_test', email: 'owner@example.com' })
    newTab.clearPendingCard()
    expect(readPendingCard()).toBeNull()
  })

  it('tries the card again at the next login when billing was down', async () => {
    writePendingCard({ id: 'pm_test', email: 'owner@example.com' })
    mockApi.saveCard.mockRejectedValueOnce(Object.assign(new Error('Billing is temporarily unavailable'), { status: 503 })).mockResolvedValue({ status: 'saved', card: {} })
    const first = render(<App />)
    expect(await screen.findByText(/card was not saved: Billing/)).toBeTruthy()
    first.unmount()
    render(<App />)
    await waitFor(() => expect(readPendingCard()).toBeNull())
    expect(mockApi.saveCard.mock.calls).toEqual([['pm_test'], ['pm_test']])
  })

  it('keeps details that could not be saved, ready to send again', async () => {
    writeDraft({ ...PROFILE, email: 'owner@example.com' })
    mockApi.account.mockResolvedValue({ ...CUSTOMER, profile: null })
    mockApi.saveProfile.mockRejectedValueOnce(new Error('Storage is down'))
    render(<App />)
    expect(await screen.findByText(/were not saved: Storage is down/)).toBeTruthy()
    expect(screen.getByLabelText('Business name').value).toBe('Acme')
  })

  it('shows total charges and hides nothing about each lead', async () => {
    mockApi.leads.mockResolvedValue({
      leads: [{ id: 'lead_1', date: '2026-12-20T12:00:00Z', status: 'delivered', summary: 'Needs a tap fixed', contact: { name: 'Lee Buyer', email: 'lee@buyer.test', phone: '' }, answers: [] }],
      charges: { total_cents: 2500, currency: 'usd', items: [{ lead_id: 'lead_1', date: '2026-12-20T12:00:00Z', status: 'succeeded', amount_cents: 2500, currency: 'usd' }] }
    })
    render(<App />)
    expect((await screen.findByText('Total charged')).parentElement.textContent).toContain('$25.00')
    expect(screen.getByRole('cell', { name: 'Lee Buyer' })).toBeTruthy()
  })

  it('asks the customer to accept a new price and sends exactly the price shown', async () => {
    const user = userEvent.setup()
    mockApi.account.mockResolvedValue({ ...CUSTOMER, price: { agreed_cents: 2500, offered_cents: 9092, currency: 'usd' } })
    mockApi.acceptPrice.mockResolvedValue({ agreed_cents: 9092, offered_cents: null, currency: 'usd' })
    render(<App />)
    expect(await screen.findByText(/You pay \$25\.00 now/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Accept $90.92 per lead' }))
    expect(mockApi.acceptPrice).toHaveBeenCalledWith(9092)
    expect(await screen.findByText('You pay $90.92 per lead.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Accept/ })).toBeNull()
  })

  it('closes the account only after typing DELETE, and removes the login last', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Service' }))
    await user.click(screen.getByRole('button', { name: 'Close account' }))
    const confirm = screen.getByRole('button', { name: 'Delete everything' })
    expect(confirm.disabled).toBe(true)
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    mockApi.closeAccount.mockRejectedValueOnce(new Error('Billing is down'))
    await user.click(confirm)
    expect(await screen.findByText('Billing is down')).toBeTruthy()
    expect(mockApi.deleteLogin).not.toHaveBeenCalled()
    await user.click(confirm)
    await waitFor(() => expect(mockApi.deleteLogin).toHaveBeenCalled())
    expect(mockApi.logout).toHaveBeenCalled()
  })

  it('shows nothing private when the account cannot be loaded, and allows a retry', async () => {
    const user = userEvent.setup()
    mockApi.account.mockRejectedValueOnce(new Error('Try again soon.'))
    render(<App />)
    expect(await screen.findByText('Try again soon.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Leads' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Your leads' })).toBeTruthy()
  })
})

describe('staff portal', () => {
  const PRODUCT = { id: 'p1', title: 'AI Resume Pack', category: 'Career', opportunity_score: 92, problem: 'Resumes are slow to write.' }
  beforeEach(() => {
    window.location.hash = '#portal'
    mockApi.getToken.mockReturnValue('token')
    mockApi.account.mockResolvedValue({ role: 'admin', email: 'me@atom5engineering.com' })
    mockApi.adminProducts.mockResolvedValue([PRODUCT])
  })

  it('shows digital products even when campaign storage is unavailable', async () => {
    mockApi.adminCampaigns.mockRejectedValue(new Error('Campaign storage is unavailable.'))
    render(<App />)
    expect(await screen.findByRole('button', { name: /AI Resume Pack/ })).toBeTruthy()
    expect(screen.getByText('Campaign storage is unavailable.')).toBeTruthy()
  })

  it('saves a sale price and an ad spend limit for a product', async () => {
    const user = userEvent.setup()
    mockApi.saveProductSales.mockImplementation(async (id, sales) => ({ ...PRODUCT, ...sales }))
    render(<App />)
    await user.type(await screen.findByLabelText('Sale price (USD)'), '19.99')
    await user.type(screen.getByLabelText('Ad spend limit (USD)'), '200')
    expect(screen.getByText(/need to sell 11 to earn back/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Save price and limit' }))
    expect(mockApi.saveProductSales).toHaveBeenCalledWith('p1', { price_cents: 1999, ad_spend_limit_cents: 20000 })
    expect(await screen.findByText(/spent \$0\.00 of \$200\.00/)).toBeTruthy()
  })

  it('calculates a lead price from the market rate and ad spend, and sends the chosen one', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('confirm', () => true)
    const customer = (result) => [{ id: 'c1', business_name: 'Ana Plumbing', email: 'ana@ana.test', service: 'active', details: { location: 'Austin, TX', service_area: 'Within 25 miles of Austin, TX', website_url: 'https://ana.test', product_url: 'javascript:alert(1)', description: 'Emergency plumbing', limitations: 'No commercial jobs', extra_emails: [] }, forms: [], responses: [], leads: [],
      pricing: { inputs: null, saved_at: null, result, price: { agreed_cents: null, offered_cents: null, currency: 'usd' } } }]
    const result = { leads: 6, leads_needed: 5, market_cents: 9092, cost_per_lead_cents: 10000, needed_cents: 13000, uses_our_cost: true, above_market: true, suggested_cents: 13000 }
    mockApi.leadMarketRates.mockResolvedValue({ source: 'LocaliQ', source_url: 'https://example.com', checked_on: '2026-12-22', industries: { 'Home and home improvement': 9092 } })
    mockApi.customers.mockResolvedValueOnce(customer(null)).mockResolvedValue(customer(result))
    mockApi.saveLeadPricing.mockResolvedValue({ result })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Customer leads' }))
    await user.click(await screen.findByText('Price calculator'))
    expect(screen.getByText('Within 25 miles of Austin, TX')).toBeTruthy()
    expect(screen.getByText('No commercial jobs')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'https://ana.test' })).toBeTruthy()
    expect(screen.getByText('javascript:alert(1)').closest('a')).toBeNull()
    await user.selectOptions(screen.getByLabelText(/Industry/), 'Home and home improvement')
    await user.type(screen.getByLabelText(/Google Ads spend/), '600')
    await user.click(screen.getByRole('button', { name: 'Calculate' }))
    expect(mockApi.saveLeadPricing).toHaveBeenCalledWith('c1', { industry: 'Home and home improvement', market_rate_cents: null, ad_spend_cents: 60000, markup_percent: 30 })
    expect(await screen.findByText(/cost more than the market rate/)).toBeTruthy()
    const amount = screen.getByLabelText(/Price per lead/)
    expect(amount.value).toBe('130.00')
    await user.clear(amount)
    await user.type(amount, '95')
    await user.click(screen.getByRole('button', { name: 'Send price to customer' }))
    expect(mockApi.setLeadPrice).toHaveBeenCalledWith('c1', 9500)
    vi.unstubAllGlobals()
  })
})
