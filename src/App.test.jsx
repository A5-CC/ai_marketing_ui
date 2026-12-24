// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { clearDraft, clearPendingCard, readDraft, readPendingCard, writeDraft, writePendingCard } from './onboarding'

const mockApi = vi.hoisted(() => {
  const names = ['getToken', 'getEmail', 'signup', 'confirmSignup', 'resendConfirmation', 'login', 'completeNewPassword', 'forgotPassword', 'confirmPasswordReset', 'logout',
    'account', 'finishSignup', 'saveProfile', 'addOffering', 'saveOffering', 'searchPlaces', 'card', 'saveCard', 'confirmCard', 'leads', 'acceptPrice', 'closeAccount', 'deleteLogin', 'discontinue', 'resume',
    'customers', 'leadMarketRates', 'saveLeadPricing', 'setLeadPrice', 'createForm', 'publishForm', 'writeAds', 'saveAdResults', 'putAdsOnGoogle', 'changeAdBudget', 'resendAds', 'startAds', 'pauseAds', 'syncGoogleAds', 'adAnalytics', 'adminProducts', 'adminCampaigns', 'saveProductSales', 'getIdeas', 'getIdeaById', 'searchMarket']
  return { usesCognito: true, ...Object.fromEntries(names.map((name) => [name, vi.fn()])) }
})
vi.mock('./api', () => ({ api: mockApi, API_BASE_URL: 'https://api.example.com' }))
const confirmWithBank = vi.hoisted(() => vi.fn())
vi.mock('./CardEntry', () => ({
  cardEntryEnabled: true, confirmWithBank, StripeMark: () => null,
  default: ({ onCard }) => <button type="button" onClick={() => onCard({ id: 'pm_test', brand: 'visa', last4: '4242' })}>Use test card</button>
}))

const BUSINESS = { business_name: 'Acme', website_url: 'https://example.com' }
const OFFERING = { name: 'Tap repair', product_url: 'https://example.com/p', description: 'Details', place_id: 'p1', location: 'Austin, TX', service_reach: '25', limitations: '' }
const DRAFT = { ...BUSINESS, ...OFFERING, email: 'owner@example.com' }
const priced = (agreed, offered = null) => ({ id: 'offering_0', ...OFFERING, service_area: 'Within 25 miles of Austin, TX', price: { agreed_cents: agreed, offered_cents: offered, declined: false, currency: 'usd' } })
const CUSTOMER = {
  role: 'customer', email: 'owner@example.com', service: 'active', profile: { ...BUSINESS, email: 'owner@example.com', extra_emails: [] },
  preferences: { product_updates: true, campaign_reports: true, lead_alerts: true, billing_updates: true }, offerings: [priced(2500)]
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
    await user.type(screen.getByLabelText('Product or service name'), 'Tap repair')
    await user.type(screen.getByLabelText('Product or service link'), 'https://example.com/product')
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
    writeDraft(DRAFT)
    writePendingCard({ id: 'pm_test', email: 'owner@example.com' })
    mockApi.account.mockResolvedValueOnce({ ...CUSTOMER, profile: null }).mockResolvedValue(CUSTOMER)
    mockApi.saveCard.mockResolvedValue({ status: 'requires_action', client_secret: 'secret' })
    confirmWithBank.mockResolvedValue('seti_1')
    mockApi.confirmCard.mockResolvedValue({ status: 'saved', card: {} })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Your leads' })).toBeTruthy()
    expect(mockApi.finishSignup.mock.calls).toEqual([[{ ...BUSINESS, offering: OFFERING }]])
    expect(mockApi.saveCard.mock.calls).toEqual([['pm_test']])
    expect(mockApi.confirmCard).toHaveBeenCalledWith('seti_1')
    expect([readDraft(), readPendingCard()]).toEqual([null, null])
  })

  it('never sends one person’s sign-up details or card to another account', async () => {
    writeDraft({ ...DRAFT, email: 'other@example.com' })
    writePendingCard({ id: 'pm_other', email: 'other@example.com' })
    render(<App />)
    expect(await screen.findByText(/were not sent to this account/)).toBeTruthy()
    expect(mockApi.finishSignup).not.toHaveBeenCalled()
    expect(mockApi.saveCard).not.toHaveBeenCalled()
  })

  it('remembers the sign-up in a new tab for a day, and drops it once another tab finishes', async () => {
    writeDraft(DRAFT)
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
    writeDraft(DRAFT)
    mockApi.account.mockResolvedValue({ ...CUSTOMER, profile: null })
    mockApi.finishSignup.mockRejectedValueOnce(new Error('Storage is down'))
    render(<App />)
    expect(await screen.findByText(/were not saved: Storage is down/)).toBeTruthy()
    expect(screen.getByLabelText('Business name').value).toBe('Acme')
    expect(screen.getByLabelText('Product or service name').value).toBe('Tap repair')
  })

  it('adds and changes products, each with its own price', async () => {
    const user = userEvent.setup()
    const second = { ...priced(null), id: 'offering_9', name: 'Water heaters' }
    mockApi.addOffering.mockResolvedValue({ profile: CUSTOMER.profile, offerings: [priced(2500), second] })
    mockApi.saveOffering.mockResolvedValue({ profile: CUSTOMER.profile, offerings: [priced(2500), { ...second, name: 'Boilers' }] })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Products and services' }))
    expect(screen.getByText('You pay $25.00 per lead.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Add a product or service' }))
    await user.type(screen.getByLabelText('Product or service name'), 'Water heaters')
    await user.type(screen.getByLabelText('Product or service link'), 'https://example.com/w')
    await user.type(screen.getByLabelText('Product or service description'), 'New heaters')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mockApi.addOffering).toHaveBeenCalledWith({ ...OFFERING, name: 'Water heaters', product_url: 'https://example.com/w', description: 'New heaters' })
    expect(await screen.findByText(/We will email you a price per lead/)).toBeTruthy()
    expect([screen.getByText('Active'), screen.getByText('Waiting for a price')]).toHaveLength(2)
    await user.click(screen.getAllByRole('button', { name: 'Change' })[1])
    const name = screen.getByLabelText('Product or service name')
    await user.clear(name)
    await user.type(name, 'Boilers')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mockApi.saveOffering).toHaveBeenCalledWith('offering_9', { ...OFFERING, name: 'Boilers' })
    expect(await screen.findByRole('heading', { name: 'Boilers' })).toBeTruthy()
  })

  it('shows total charges and hides nothing about each lead', async () => {
    mockApi.leads.mockResolvedValue({
      leads: [{ id: 'lead_1', date: '2026-12-20T12:00:00Z', status: 'delivered', offering: 'Tap repair', summary: 'Needs a tap fixed', contact: { name: 'Lee Buyer', email: 'lee@buyer.test', phone: '' }, answers: [] },
        { id: 'lead_2', date: '2026-12-21T12:00:00Z', status: 'payment_failed', offering: 'Tap repair', summary: 'Needs a sink' }],
      charges: { total_cents: 2500, currency: 'usd', items: [{ lead_id: 'lead_2', date: '2026-12-21T12:00:00Z', status: 'failed', amount_cents: 3000, currency: 'usd' }, { lead_id: 'lead_1', date: '2026-12-20T12:00:00Z', status: 'succeeded', amount_cents: 2500, currency: 'usd' }] }
    })
    render(<App />)
    expect((await screen.findByText('Total charged')).parentElement.textContent).toContain('$25.00')
    expect(screen.getByRole('cell', { name: 'Lee Buyer' })).toBeTruthy()
    expect(screen.getByText('Tap repair · Dec 20, 2026 · Cost: $25.00')).toBeTruthy()
    expect(screen.getByText('Tap repair · Dec 21, 2026 · Cost: $30.00 (not paid yet)')).toBeTruthy()
  })

  it('asks the customer to accept a new price and sends exactly the price shown', async () => {
    const user = userEvent.setup()
    mockApi.account.mockResolvedValue({ ...CUSTOMER, offerings: [priced(2500, 9092)] })
    mockApi.acceptPrice.mockResolvedValue({ offerings: [priced(9092)] })
    render(<App />)
    expect(await screen.findByText(/You pay \$25\.00 now/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Accept $90.92 per lead' }))
    expect(mockApi.acceptPrice).toHaveBeenCalledWith('offering_0', 9092)
    expect(await screen.findByText('Tap repair: you pay $90.92 per lead.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Accept/ })).toBeNull()
  })

  it('lets a customer change their mind after saying no by email', async () => {
    const said = priced(null, 9092)
    mockApi.account.mockResolvedValue({ ...CUSTOMER, offerings: [{ ...said, price: { ...said.price, declined: true } }] })
    render(<App />)
    expect(await screen.findByText(/You said no to this price/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Accept $90.92 per lead' })).toBeTruthy()
  })

  it('stops the service only after the customer says they are sure', async () => {
    const user = userEvent.setup()
    mockApi.discontinue.mockRejectedValueOnce(new Error('Storage is down')).mockResolvedValue({ service: 'discontinued' })
    mockApi.resume.mockResolvedValue({ service: 'active' })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Service' }))
    await user.click(screen.getByRole('button', { name: 'Stop service' }))
    expect(screen.getByRole('dialog', { name: 'Are you sure you want to stop your service?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'No, keep it on' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(mockApi.discontinue).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Stop service' }))
    await user.click(screen.getByRole('button', { name: 'Yes, stop my service' }))
    expect(await within(screen.getByRole('dialog')).findByText('Storage is down')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Yes, stop my service' }))
    expect(await screen.findByRole('heading', { name: 'Your service is stopped' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Start service again' }))
    expect(await screen.findByRole('heading', { name: 'Your service is on' })).toBeTruthy()
  })

  it('closes the account only after typing DELETE, and removes the login last', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Service' }))
    await user.click(screen.getByRole('button', { name: 'Close account' }))
    expect(screen.queryByRole('button', { name: 'Delete everything' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'No, keep my account' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Close account' }))
    await user.click(screen.getByRole('button', { name: 'Yes, continue' }))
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

  it('shows each product with its one form, ads and spend, and sends the price staff type in', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('confirm', () => true)
    const result = { leads: 6, leads_needed: 5, market_cents: 9092, cost_per_lead_cents: 10000, needed_cents: 13000, uses_our_cost: true, above_market: true, suggested_cents: 13000 }
    const ads = { data: { keywords: ['plumber austin'], negative_keywords: ['jobs'], ads: [1, 2, 3].map((number) => ({ number, headlines: [`Leaking tap ${number}`, 'Austin plumbing', 'Tell us more'], descriptions: ['Say what you need.', 'It is quick.'] })) } }
    const offering = (id, name, more) => ({
      id, name, description: `${name} for homes`, limitations: 'No commercial jobs', location: 'Austin, TX', service_area: 'Within 25 miles of Austin, TX', product_url: 'javascript:alert(1)',
      ad_area: { name: '25 miles around Austin, TX' }, form: null, ads: null, results: { ad_spend_cents: 0, impressions: 0, clicks: 0 }, lead_count: 0, responses: [], leads: [],
      launch_steps: [{ step: 'We set the lead price', done: false }],
      pricing: { inputs: null, saved_at: null, result: null, price: { agreed_cents: null, offered_cents: null, currency: 'usd' } }, ...more
    })
    const form = { id: 'form_1', data: { status: 'published', version: 2, live_version: 1, heading: 'Need a plumber?' } }
    mockApi.leadMarketRates.mockResolvedValue({ source: 'LocaliQ', source_url: 'https://example.com', checked_on: '2026-12-22', industries: { 'Home and home improvement': 9092 } })
    mockApi.customers.mockResolvedValue([{ id: 'c1', business_name: 'Ana Plumbing', email: 'ana@ana.test', service: 'active', details: { website_url: 'https://ana.test', extra_emails: [] },
      offerings: [offering('offering_0', 'Emergency plumbing', { form, form_link: 'https://forms.example.com/f/form_1', ads, lead_count: 6, leads: [{ id: 'lead_1', created_at: '2026-12-20T12:00:00Z', charge: { amount_cents: 9000, currency: 'usd', status: 'succeeded' },
        data: { status: 'delivered', summary: 'Needs a tap fixed', contact: { name: 'Lee Buyer', email: 'lee@buyer.test', phone: '555' }, answers: [] } }], results: { ad_spend_cents: 60000, impressions: 1200, clicks: 80 },
        launch_steps: [{ step: 'We set the lead price', done: true }], pricing: { inputs: null, saved_at: null, result, price: { agreed_cents: 9000, offered_cents: null, currency: 'usd' } } }), offering('offering_9', 'Water heaters'),
        offering('offering_8', 'Boilers', { pricing: { inputs: null, saved_at: null, result: null, price: { agreed_cents: null, offered_cents: 8000, declined: true, currency: 'usd' } } })] }])
    mockApi.setLeadPrice.mockResolvedValueOnce({ emailed: true }).mockResolvedValueOnce({ emailed: false })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Customer leads' }))
    const first = within(await screen.findByRole('region', { name: 'Emergency plumbing' }))
    const second = within(screen.getByRole('region', { name: 'Water heaters' }))
    expect(screen.getByRole('link', { name: 'https://ana.test' })).toBeTruthy()
    expect(first.getByText('javascript:alert(1)').closest('a')).toBeNull()
    expect(first.getByText(/shown ·/).textContent).toBe('$600.00 · 1,200 times shown · 80 clicks · 6 leads · $100.00 per lead')
    for (const link of ['https://forms.example.com/f/form_1', 'https://forms.example.com/f/form_1?ad=3']) {
      expect(first.getByText(link).closest('a').getAttribute('href')).toBe(link)
    }
    expect(first.getByText('Shown in: 25 miles around Austin, TX')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Waiting for a lead price' }).parentElement.textContent).toContain('Ana Plumbing, Water heaters')
    expect(screen.queryByText('Ana Plumbing, Emergency plumbing')).toBeNull()
    expect(screen.getByText('Ana Plumbing, Boilers (said no to $80.00)')).toBeTruthy()
    expect(first.getByText('Active')).toBeTruthy()
    expect(first.getByText('Paid and sent · Dec 20, 2026 · Cost: $90.00')).toBeTruthy()
    expect(first.getByRole('link', { name: 'lee@buyer.test' })).toBeTruthy()
    await user.click(first.getByRole('button', { name: 'Publish new version' }))
    expect(mockApi.publishForm).toHaveBeenCalledWith('c1', 'form_1', true)
    expect(second.getByText(/No form yet/)).toBeTruthy()

    await user.type(second.getByLabelText(/Price per lead/), '95')
    await user.click(second.getByRole('button', { name: 'Send price to customer' }))
    expect(mockApi.setLeadPrice.mock.calls).toEqual([['c1', 'offering_9', 9500]])
    expect(await second.findByText('Price sent.')).toBeTruthy()
    await user.type(second.getByLabelText(/Price per lead/), '96')
    await user.click(second.getByRole('button', { name: 'Send price to customer' }))
    expect(await second.findByText(/email could not be sent/)).toBeTruthy()

    const type = async (label, value) => { const input = first.getByLabelText(label); await user.clear(input); await user.type(input, value) }
    await type(/Spent so far/, '725.50')
    await type('Clicks', '95')
    await user.click(first.getByRole('button', { name: 'Save totals' }))
    expect(mockApi.saveAdResults.mock.calls).toEqual([['c1', 'offering_0', { ad_spend_cents: 72550, impressions: 1200, clicks: 95 }]])

    await user.click(first.getByText('Help me choose a price'))
    await user.selectOptions(first.getByLabelText(/Industry/), 'Home and home improvement')
    await user.click(first.getByRole('button', { name: 'Calculate' }))
    expect(mockApi.saveLeadPricing).toHaveBeenCalledWith('c1', 'offering_0', { industry: 'Home and home improvement', market_rate_cents: null, markup_percent: 30 })
    expect(first.getByText(/cost more than the market rate/)).toBeTruthy()
    vi.unstubAllGlobals()
  })

  it('puts ads on Google paused, links to them, and starts them only after a warning', async () => {
    const user = userEvent.setup()
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    const link = 'https://ads.google.com/aw/ads?campaignId=9'
    const ads = { data: { keywords: ['plumber'], negative_keywords: [], ads: [1, 2].map((number) => ({ number, headlines: [`Tap ${number}`, 'b', 'c'], descriptions: ['d', 'e'] })) } }
    const customer = (done, google) => [{ id: 'c1', business_name: 'Ana', email: 'a@a.test', service: 'active', details: { extra_emails: [] }, offerings: [{
      id: 'o1', name: 'Taps', ad_area: { name: 'Texas' }, form: null, ads, results: { ad_spend_cents: 0, impressions: 0, clicks: 0 }, lead_count: 0, responses: [], leads: [],
      launch_steps: [{ step: 'The form is live', done }], google, pricing: { inputs: null, saved_at: null, result: null, price: { agreed_cents: 500, offered_cents: null, currency: 'usd' } } }] }]
    const google = { state: 'paused', daily_budget_cents: 500, max_click_cents: 200, outdated: false, link, ads: [{ number: 1, state: 'rejected', topics: ['capitalization'] }, { number: 2, state: 'approved', topics: [] }] }
    mockApi.leadMarketRates.mockResolvedValue({ industries: {} })
    mockApi.adAnalytics.mockResolvedValue({ google_analytics: false, products: [] })
    mockApi.customers.mockResolvedValueOnce(customer(false, null)).mockResolvedValueOnce(customer(true, null)).mockResolvedValueOnce(customer(true, google))
      .mockResolvedValue(customer(true, { ...google, state: 'running', outdated: true }))
    const first = render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Customer leads' }))
    await screen.findByText('Before the ads can start')
    expect(screen.queryByText('Put these ads on Google')).toBeNull()
    first.unmount()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Customer leads' }))
    await user.type(await screen.findByLabelText(/Budget per day/), '5')
    await user.type(screen.getByLabelText(/Most for one click/), '2')
    await user.click(screen.getByRole('button', { name: 'Create on Google, paused' }))
    expect(mockApi.putAdsOnGoogle).toHaveBeenCalledWith('c1', 'o1', { daily_budget_cents: 500, max_click_cents: 200 })
    expect((await screen.findByRole('link', { name: 'View ad 1 in Google Ads' })).getAttribute('href')).toBe(link)
    expect(screen.getByText(/Rejected by Google: capitalization/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Start the ads' }))
    expect(confirm.mock.calls[0][0]).toContain('$5.00 a day')
    expect(mockApi.startAds).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Start the ads' }))
    expect(mockApi.startAds).toHaveBeenCalledWith('c1', 'o1')
    // The ads were rewritten here, so the ones shown are not the ones on Google.
    expect(await screen.findByText(/Google still has the old ones/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'View ad 1 in Google Ads' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Pause the ads' }))
    expect(mockApi.pauseAds).toHaveBeenCalledWith('c1', 'o1')
    vi.unstubAllGlobals()
  })

  it('shows the ad analytics of each customer by product, on the Customer leads tab', async () => {
    const user = userEvent.setup()
    const days = (visits) => Array.from({ length: 90 }, (_, index) => ({ day: new Date(Date.UTC(2026, 9, index + 1)).toISOString().slice(0, 10), visits, responses: 1, leads: 0 }))
    const product = (customer, name, more) => ({ customer_id: customer, offering_id: name, name, ad_area: 'Texas', entered_at: null, ad_spend_cents: 0, impressions: 0, clicks: 0, visits: 0, responses: 0, leads: 0, ads: [], days: days(0), ...more })
    const customer = (id, name) => ({ id, business_name: name, email: `${id}@x.test`, service: 'active', details: { extra_emails: [] }, offerings: [] })
    mockApi.leadMarketRates.mockResolvedValue({ industries: {} })
    mockApi.customers.mockResolvedValue([customer('c1', 'Ana Plumbing'), customer('c2', 'Ben Bakery'), customer('c3', 'New Shop')])
    mockApi.adAnalytics.mockResolvedValue({ google_analytics: false, products: [
      product('c1', 'Leaks', { ad_spend_cents: 10000, impressions: 1000, clicks: 50, visits: 45, responses: 10, leads: 4, days: days(2), ads: [{ number: 1, headline: 'Leaking tap', visits: 40, responses: 10, leads: 4 }] }),
      product('c1', 'Boilers', { ad_spend_cents: 5000, leads: 1, days: days(3) }), product('c2', 'Cakes', { ad_spend_cents: 700 })] })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Customer leads' }))
    expect(screen.queryByRole('button', { name: 'Ad analytics' })).toBeNull()
    const card = async (name) => within((await screen.findByRole('heading', { name })).closest('section'))
    const tile = (area, label) => area.getAllByText(label)[0].parentElement.textContent
    expect(tile(await card(/All customers/), 'Spent on ads')).toContain('$157.00')
    const ana = await card('Ana Plumbing')
    expect(tile(ana, 'Spent on ads')).toContain('$150.00')
    expect(tile(ana, 'Ad cost per lead')).toContain('$30.00')
    expect(tile(ana, 'Clicks')).toContain('5.0% of times shown')
    expect(ana.getByRole('rowheader', { name: 'Ad 1: Leaking tap' })).toBeTruthy()
    expect(ana.getAllByRole('rowheader', { name: 'Not from one of these ads' }).map((cell) => cell.parentElement.textContent)).toEqual(['Not from one of these ads500'])
    expect(ana.queryByText('Cakes')).toBeNull()
    expect(ana.getByRole('img', { name: /Form visits: 150 in the last 30 days/ })).toBeTruthy()
    await user.selectOptions(ana.getByLabelText('Product or service'), 'Boilers')
    await user.click(ana.getByRole('button', { name: '7 days' }))
    expect(ana.getByRole('img', { name: /Form visits: 21 in the last 7 days/ })).toBeTruthy()
    const ben = await card('Ben Bakery')
    expect(tile(ben, 'Spent on ads')).toContain('$7.00')
    expect(ben.queryByLabelText('Product or service')).toBeNull()
    expect((await card('New Shop')).queryByText('Ad analytics')).toBeNull()
  })
})
