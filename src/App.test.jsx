// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { features } from './features'
import { clearDraft, clearPendingCard, readDraft, readPendingCard, writeDraft, writePendingCard } from './onboarding'

const mockApi = vi.hoisted(() => {
  const names = ['getToken', 'getEmail', 'signup', 'confirmSignup', 'resendConfirmation', 'login', 'completeNewPassword', 'forgotPassword', 'confirmPasswordReset', 'logout',
    'account', 'finishSignup', 'saveProfile', 'addOffering', 'saveOffering', 'searchPlaces', 'card', 'saveCard', 'confirmCard', 'leads', 'acceptPrice', 'closeAccount', 'deleteLogin', 'discontinue', 'resume',
    'customers', 'leadMarketRates', 'saveLeadPricing', 'setLeadPrice', 'createForm', 'publishForm', 'writeAds', 'saveAdResults', 'putAdsOnGoogle', 'changeAdBudget', 'resendAds', 'startAds', 'pauseAds', 'syncGoogleAds', 'adAnalytics',
    'ideas', 'checkIdea', 'earnings', 'makeProduct', 'removeIdea', 'restoreIdea', 'products', 'product', 'productFile', 'productPage', 'saveProductSales', 'useProductVersion', 'retryProduct', 'publishProduct', 'unpublishProduct',
    'removeProduct', 'restoreProduct', 'campaigns', 'createCampaign', 'launchCampaign', 'syncCampaigns', 'stopCampaign', 'productChat', 'askProductChat', 'newProductChat']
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
  mockApi.ideas.mockResolvedValue({ ideas: [], removed: [] })
  mockApi.products.mockResolvedValue({ products: [], removed: [], ad_channels: [] })
  mockApi.campaigns.mockResolvedValue([])
  mockApi.productChat.mockResolvedValue({ id: 'c1', messages: [], answering: false })
  mockApi.productFile.mockResolvedValue(new Blob(['x']))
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
  beforeEach(() => {
    window.location.hash = '#portal'
    mockApi.getToken.mockReturnValue('token')
    mockApi.account.mockResolvedValue({ role: 'admin', email: 'me@atom5engineering.com' })
  })

  it('opens on the customer leads and hides the digital products', async () => {
    mockApi.customers.mockResolvedValue([])
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'No customers yet' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Digital products' })).toBeNull()
    expect(mockApi.products).not.toHaveBeenCalled()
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

describe('digital products', () => {
  const ALL = { content: 1, cover: 1, page: 1, ad: 1, picture: 1, search: 1 }
  const PRODUCT = {
    id: 'planner-1', idea_id: 'idea-1', title: 'Calm Planner', category: 'Wellness', price_cents: null, suggested_price_cents: 1200, price_reason: 'Others ask about this.', ad_spend_limit_cents: 0,
    versions: ALL, latest: ALL, sales_count: 0, sales_cents: 0, updated_at: '1', kept_per_sale_cents: null, working: null, problem: null, ready: true, live: false, unpublished_changes: false,
    sales_link: 'https://www.shop.example/p/planner-1'
  }
  const DETAIL = {
    files: { name: 'Calm-Planner.pdf', bytes: 222000, form: '16-page PDF', pictures: 2 }, check: { passed: true, problems: [], notes: [] }, outline: { subtitle: 'One page a day', sections: ['Plan a day'], sheets: [] },
    search: { ads: [{ number: 1, headlines: ['Calm day planner', 'One page', 'Download it'], descriptions: ['See your day.', 'Print it.'] }, { number: 2, headlines: ['Plan one day', 'B', 'C'], descriptions: ['D', 'E'] }], keywords: ['daily planner pdf'], negative_keywords: ['free'] },
    ad: { headline: 'Your day on one page', primary_text: 'A planner for busy heads.', description: 'Download today', call_to_action: 'Shop now', audience: { age_min: 25, age_max: 55, interests: ['Planners'], note: 'People who like paper' }, where_to_sell: 'Start with Instagram.' },
    picture: { description: 'The planner on a desk' }
  }
  const IDEA = { id: 'idea-1', title: 'Planner for busy heads', category: 'Wellness', problem: 'Days get lost.', gap: 'Too much on a page.', opportunity_score: null, demand_score: null, competition_score: null, reasons: null, market: null }
  const CHECKED = {
    ...IDEA, opportunity_score: 42, demand_score: 70, competition_score: 80, reasons: 'Many exist already.',
    market: {
      checked_at: '2026-12-24T15:00:00+00:00', pages_read: 90, prices: { low: 300, middle: 1250, high: 2000, paid: 3, free: 1 },
      kinds: [{ name: 'Paper planner', days: 90, sellers: 1051, orders: 1500, all_cents: 2482929, order_cents: 2360, middle_cents: 2400, tenth_cents: 52559, url: 'https://shops.example/paper' },
        { name: 'Rare planner', days: 90, sellers: 6, orders: 9, all_cents: 13230, order_cents: 1470, middle_cents: 1200, tenth_cents: null, url: 'https://shops.example/rare' }],
      similar: [{ name: 'Quiet Planner', price_cents: 1250, ratings: 7000, url: 'https://market.example/quiet', site: 'market.example', dated: '2026-07-01' }, { name: 'Starter page', price_cents: 0, ratings: null, url: 'javascript:alert(1)', site: 'odd.example', dated: null }],
      shops: [{ name: 'QuietShop', sales: 61100, sales_per_week: 110, open_for: '10 years open', url: 'https://market.example/shop', site: 'market.example', dated: null }, { name: 'SmallShop', sales: 90, sales_per_week: 0.4, open_for: null, url: 'https://market.example/small', site: 'market.example', dated: null }],
      facts: [{ says: '5 million people plan on paper.', quote: '5 million', url: 'https://statistics.example/paper', site: 'statistics.example', dated: '2026-12-04' }]
    }
  }
  const MONTH = {
    days: 30, ads_cents: 30000, visits: 600, even_buyers_per_100: 4.2, even_price_cents: 5500, checked_on: '2026-12-24', sources: [{ says: 'A click costs this much.', name: 'A study', url: 'https://study.example/' }],
    months: [['weak', 0.5, 3, -26400], ['typical', 1, 6, -22800], ['strong', 3, 18, -8400]].map(([name, buyers, sales, left]) => ({ name, buyers_per_100: buyers, sales, result_cents: left }))
  }
  let shelf

  beforeEach(() => {
    features.digitalProducts = true
    window.location.hash = '#portal'
    mockApi.getToken.mockReturnValue('token')
    mockApi.account.mockResolvedValue({ role: 'admin', email: 'me@atom5engineering.com' })
    shelf = { products: [PRODUCT], removed: [], ad_channels: [] }
    mockApi.products.mockImplementation(async () => shelf)
    mockApi.product.mockImplementation(async (id) => ({ ...shelf.products.find((item) => item.id === id), ...DETAIL }))
    mockApi.ideas.mockResolvedValue({ ideas: [IDEA], removed: [] })
    mockApi.productPage.mockResolvedValue({ html: '<h1>Buy the planner</h1>' })
    URL.createObjectURL = vi.fn(() => 'blob:picture')
    URL.revokeObjectURL = vi.fn()
    vi.stubGlobal('confirm', vi.fn(() => true))
  })
  afterEach(() => { features.digitalProducts = false; vi.useRealTimers(); vi.unstubAllGlobals() })

  const change = (values, id = PRODUCT.id) => { shelf = { ...shelf, products: shelf.products.map((item) => (item.id === id ? { ...item, ...values, updated_at: `${item.updated_at}+` } : item)) } }

  it('turns a market idea into a product and follows the work until it is done', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    shelf = { ...shelf, products: [] }
    mockApi.makeProduct.mockImplementation(async () => {
      const started = { ...PRODUCT, title: IDEA.title, versions: {}, latest: {}, ready: false, working: 'Writing the product' }
      shelf = { ...shelf, products: [started] }
      return started
    })
    mockApi.product.mockImplementation(async () => ({ ...shelf.products[0], ...(shelf.products[0].ready ? DETAIL : { files: null, check: null, outline: null, ad: null, picture: null }) }))
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Make this a product' }))
    expect(mockApi.makeProduct).toHaveBeenCalledWith('idea-1')
    const work = await screen.findByRole('region', { name: IDEA.title })
    expect(within(work).getByText(/Writing the product\. A new product takes/)).toBeTruthy()
    expect(within(work).getByRole('button', { name: 'Remove' }).disabled).toBe(true)
    change({ ...PRODUCT, title: 'Calm Planner' })
    await vi.advanceTimersByTimeAsync(4500)
    const done = await screen.findByRole('region', { name: 'Calm Planner' })
    expect(await within(done).findByText('16-page PDF · 222 KB')).toBeTruthy()
    expect(within(done).queryByText(/Writing the product/)).toBeNull()
    const looks = mockApi.products.mock.calls.length
    await vi.advanceTimersByTimeAsync(20000)
    expect(mockApi.products.mock.calls.length).toBe(looks)
  })

  it('sends the chat what is open, and shows what the chat changed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const asked = { role: 'user', text: 'Make it teal', at: '1' }
    mockApi.askProductChat.mockImplementation(async () => {
      const waiting = { id: 'c1', messages: [asked], answering: true }
      mockApi.productChat.mockResolvedValue(waiting)
      return waiting
    })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Meta ads' }))
    await user.type(screen.getByLabelText('Your message'), 'Make it teal{Enter}')
    expect(mockApi.askProductChat).toHaveBeenCalledWith({ text: 'Make it teal', product_id: 'planner-1', part: 'ad' })
    expect(await screen.findByText('Thinking…')).toBeTruthy()
    // The answer comes with a product that was not there before, so that one opens.
    mockApi.productChat.mockResolvedValue({ id: 'c1', messages: [asked, { role: 'assistant', text: 'I made **two** planners.', at: '2' }], answering: false })
    shelf = { ...shelf, products: [{ ...PRODUCT, id: 'planner-2', title: 'Teal Planner' }, PRODUCT] }
    await vi.advanceTimersByTimeAsync(2500)
    expect((await screen.findByText('two')).tagName).toBe('STRONG')
    expect(await screen.findByRole('region', { name: 'Teal Planner' })).toBeTruthy()
    expect(screen.getByLabelText('Your message').value).toBe('')
    // An idea can be the subject too, or nothing at all.
    await user.click(screen.getByRole('button', { name: 'Discuss' }))
    await user.type(screen.getByLabelText('Your message'), 'Is it any good?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(mockApi.askProductChat).toHaveBeenLastCalledWith({ text: 'Is it any good?', idea_id: 'idea-1' })
  })

  it('checks the market of an idea and shows every figure with its source', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    let idea = IDEA
    mockApi.ideas.mockImplementation(async () => ({ ideas: [idea], removed: [] }))
    mockApi.checkIdea.mockImplementation(async () => { idea = { ...idea, checking: true, check_problem: null } })
    mockApi.earnings.mockResolvedValue(MONTH)
    render(<App />)
    const card = await screen.findByRole('article', { name: IDEA.title })
    expect(within(card).getByText(/no figures on this market yet/)).toBeTruthy()
    expect(card.textContent).not.toContain('/100')
    await user.click(within(card).getByRole('button', { name: 'Check the market' }))
    expect(mockApi.checkIdea).toHaveBeenCalledWith('idea-1')
    expect(await within(card).findByText(/takes a minute or two/)).toBeTruthy()
    idea = { ...CHECKED, checking: false }
    await vi.advanceTimersByTimeAsync(4500) // It looks again by itself.
    expect(await within(card).findByText('$3.00 to $20.00, the middle one $12.50')).toBeTruthy()
    expect(within(card).getByRole('link', { name: 'QuietShop' }).href).toBe('https://market.example/shop')
    const sellers = within(card).getByRole('link', { name: 'Paper planner, on Whop' })
    expect(sellers.href).toBe('https://shops.example/paper')
    expect(sellers.closest('dd').textContent).toBe('Paper planner, on Whop: half of the 1,051 sellers took in less than $24.00 in 90 days, one in ten more than $526')

    await user.click(within(card).getByRole('button', { name: 'All figures and what it could earn' }))
    const dialog = await screen.findByRole('dialog', { name: `The market for “${IDEA.title}”` })
    expect(mockApi.earnings).toHaveBeenCalledWith(2400, 1000, '') // What buyers of such products pay on average.
    expect(await within(dialog).findByText('At this price, even a strong shop would lose money on these ads.')).toBeTruthy()
    for (const text of ['-$84.00', 'Free', 'about 110', 'less than 1', 'Many exist already.', '$24,829', '$526', '6 sellers, $14.70 an order on average']) expect(within(dialog).getByText(text)).toBeTruthy()
    expect(within(dialog).getByRole('link', { name: 'statistics.example, page from Dec 2026' }).href).toBe('https://statistics.example/paper')
    expect(within(dialog).getByRole('link', { name: 'Quiet Planner' }).href).toBe('https://market.example/quiet')
    expect(within(dialog).queryByRole('link', { name: 'Starter page' })).toBeNull() // That is no web address.
    expect(within(dialog).getByText('A study').href).toBe('https://study.example/')
    const price = within(dialog).getByLabelText('Price (USD)')
    await user.clear(price)
    await user.type(price, '49')
    await vi.advanceTimersByTimeAsync(500)
    expect(mockApi.earnings).toHaveBeenLastCalledWith(4900, 1000, '')
    // A check that fails leaves the figures there were.
    await user.click(within(dialog).getByRole('button', { name: 'Check again' }))
    expect(within(dialog).getByRole('button', { name: 'Check again' }).disabled).toBe(true)
    idea = { ...CHECKED, checking: false, check_problem: 'The web search did not answer.' }
    await vi.advanceTimersByTimeAsync(4500)
    expect(await within(dialog).findByText('The web search did not answer. These are the figures from before.')).toBeTruthy()
    expect(within(dialog).getByText('61,100')).toBeTruthy()
  })

  it('counts visits and sales of a product and works out a month with them', async () => {
    const user = userEvent.setup()
    const day = (number, visits, sales) => ({ day: `2026-12-${String(number).padStart(2, '0')}`, visits, sales, sales_cents: sales * 1900 })
    const results = { visits: 0, sales: 0, sales_cents: 0, days: Array.from({ length: 30 }, (_, at) => day(at + 1, 0, 0)) }
    mockApi.product.mockImplementation(async () => ({ ...shelf.products[0], ...DETAIL, results }))
    mockApi.earnings.mockResolvedValue({ ...MONTH, months: [...MONTH.months, { name: 'own', buyers_per_100: 2.5, sales: 15, result_cents: -3000 }] })
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Earnings' }))
    expect(await screen.findByText('Visits and sales are counted here once it is on sale.')).toBeTruthy()
    expect(mockApi.earnings).toHaveBeenLastCalledWith(1200, 1000, 'planner-1') // The price the AI suggests, until one is saved.
    // Whoever comes back to this part sees what happened in the meantime.
    Object.assign(results, { visits: 120, sales: 3, sales_cents: 5700, days: [...results.days.slice(0, 29), day(30, 120, 3)] })
    await user.click(screen.getByRole('button', { name: 'Meta ads' }))
    await user.click(screen.getByRole('button', { name: 'Earnings' }))
    expect(await screen.findByText('$57.00')).toBeTruthy()
    expect(screen.getByRole('img', { name: /Visits, last 30 days: 120/ })).toBeTruthy()
    expect((await screen.findByText('This page so far')).closest('tr').textContent).toContain('-$30.00')
  })

  it('links what the chat read on the web', async () => {
    const sources = [{ title: 'Quiet Planner', url: 'https://market.example/quiet' }, { title: 'Odd page', url: 'javascript:alert(1)' }]
    const many = Array.from({ length: 6 }, (_, at) => ({ title: `Kind ${at}`, url: `https://many.example/${at}` }))
    mockApi.productChat.mockResolvedValue({ id: 'c1', answering: false, messages: [
      { role: 'user', text: 'What do they cost?', at: '1' }, { role: 'assistant', text: 'About **$13 [1]**, one page says [2]. No source [3].', at: '2', sources },
      { role: 'user', text: 'What sells?', at: '3' }, { role: 'assistant', text: 'These six.', at: '4', sources: many }] })
    render(<App />)
    const chat = await screen.findByRole('log')
    expect((await within(chat).findByRole('link', { name: 'Source 1' })).href).toBe('https://market.example/quiet')
    expect(within(chat).getByRole('link', { name: 'Quiet Planner' }).target).toBe('_blank')
    expect(chat.querySelectorAll('a:not([href*="many"])').length).toBe(2)
    expect(chat.textContent).toContain('About $13 [1], one page says [2]. No source [3].')
    expect(['2 sources', '6 sources'].map((name) => within(chat).getByText(name).closest('details').open)).toEqual([true, false]) // A long list is folded.
  })

  it('previews the product, the page and the ad', async () => {
    const user = userEvent.setup()
    const saved = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { saved.push(this.download) })
    render(<App />)
    const work = await screen.findByRole('region', { name: 'Calm Planner' })
    await user.click(await within(work).findByRole('button', { name: 'Download the product' }))
    expect(mockApi.productFile).toHaveBeenCalledWith('planner-1', 'download')
    await waitFor(() => expect(saved).toEqual(['Calm-Planner.pdf']))
    click.mockRestore()
    expect((await within(work).findByRole('img', { name: 'Cover of Calm Planner' })).src).toBe('blob:picture')
    await user.click(within(work).getByRole('button', { name: 'Look at page picture 2' }))
    expect(await screen.findByRole('dialog', { name: 'Calm Planner' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await user.click(within(work).getByRole('button', { name: 'Sales page' }))
    const page = await within(work).findByTitle('The sales page')
    expect(page.getAttribute('sandbox')).toBe('') // Nothing on the page can run or be sent from here.
    expect(page.getAttribute('srcdoc')).toContain('Buy the planner')
    expect(within(work).queryByRole('link', { name: PRODUCT.sales_link })).toBeNull()

    await user.click(within(work).getByRole('button', { name: 'Meta ads' }))
    const ad = within(work).getByRole('figure', { name: 'The ad on Facebook' })
    for (const text of ['shop.example', 'Your day on one page', 'Shop now']) expect(within(ad).getByText(text)).toBeTruthy()
    await user.click(within(work).getByRole('button', { name: 'Instagram' }))
    expect(within(work).getByRole('figure', { name: 'The ad on Instagram' })).toBeTruthy()
    await user.click(within(work).getByRole('button', { name: 'Copy the text' }))
    expect(await window.navigator.clipboard.readText()).toContain('Headline: Your day on one page')
    expect(within(work).getByText(/Meta Ads is not connected yet/)).toBeTruthy()
    expect(within(work).queryByRole('button', { name: 'Prepare this ad' })).toBeNull()
  })

  it('puts a product on sale only with a passed check and a saved price', async () => {
    const user = userEvent.setup()
    mockApi.saveProductSales.mockImplementation(async (id, sales) => change({ ...sales, kept_per_sale_cents: 1815 }))
    mockApi.publishProduct.mockImplementation(async () => change({ live: true }))
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Price and sale' }))
    expect(screen.getByRole('button', { name: 'Put on sale' }).disabled).toBe(true)
    const price = screen.getByLabelText('Sale price (USD)')
    expect(price.value).toBe('12.00')
    await user.clear(price)
    await user.type(price, '19')
    await user.type(screen.getByLabelText('Most to spend on ads (USD)'), '200')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mockApi.saveProductSales).toHaveBeenCalledWith('planner-1', { price_cents: 1900, ad_spend_limit_cents: 20000 })
    expect(await screen.findByText('$18.15')).toBeTruthy()
    expect(screen.getByText(/you need 12 sales/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Put on sale' }))
    expect(window.confirm.mock.lastCall[0]).toContain('$19.00')
    expect(await screen.findByRole('link', { name: PRODUCT.sales_link })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Put on sale' })).toBeNull()
  })

  it('shows what the safety check found, goes back to older versions, and can remove and bring back', async () => {
    const user = userEvent.setup()
    change({ versions: { ...ALL, content: 2 }, latest: { ...ALL, content: 2 }, price_cents: 1900 })
    mockApi.product.mockImplementation(async () => ({ ...shelf.products[0], ...DETAIL, check: { passed: false, problems: ['The page counts 3 lists, but there are 2.'], notes: [] } }))
    render(<App />)
    expect(await screen.findByText('The page counts 3 lists, but there are 2.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Fix it with the chat' }))
    expect(screen.getByLabelText('Your message').value).toBe('Please fix what the safety check found.')
    await user.click(screen.getByRole('button', { name: 'Older version of product' }))
    expect(mockApi.useProductVersion).toHaveBeenCalledWith('planner-1', 'content', 1)
    expect(screen.getByRole('button', { name: 'Newer version of product' }).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Price and sale' }))
    expect(screen.getByRole('button', { name: 'Put on sale' }).disabled).toBe(true)
    mockApi.removeProduct.mockImplementation(async () => { shelf = { ...shelf, products: [], removed: [PRODUCT] } })
    await user.click(within(screen.getByRole('region', { name: 'Calm Planner' })).getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText(/No products yet/)).toBeTruthy()
    mockApi.restoreProduct.mockImplementation(async () => { shelf = { ...shelf, products: [PRODUCT], removed: [] } })
    await user.click(screen.getByRole('button', { name: 'Bring back' }))
    expect(mockApi.restoreProduct).toHaveBeenCalledWith('planner-1')
    expect(await screen.findByRole('region', { name: 'Calm Planner' })).toBeTruthy()
  })

  it('offers another try after work that failed, and shows the products even when one part cannot be read', async () => {
    const user = userEvent.setup()
    change({ problem: 'The AI agent did not return a usable answer', ready: false })
    mockApi.campaigns.mockRejectedValue(new Error('Campaign storage is unavailable.'))
    render(<App />)
    const work = await screen.findByRole('region', { name: 'Calm Planner' })
    expect(within(work).getByText('Not finished')).toBeTruthy()
    await user.click(within(work).getByRole('button', { name: 'Try again' }))
    expect(mockApi.retryProduct).toHaveBeenCalledWith('planner-1')
    expect((await screen.findAllByText('Campaign storage is unavailable.')).length).toBeTruthy()
  })

  const CAMPAIGN = { id: 'k1', product_id: 'planner-1', status: 'paused', headline: 'Your day', daily_budget_cents: 500, spend_cents: 0, impressions: 0, clicks: 0, provider: 'meta', versions: { ad: 1, picture: 1 },
    places: ['facebook'], interests: ['Planners'], unknown_interests: ['Moon lists'], audience_size: [1000000, 1200000], review: 'in_review', review_reasons: [], note: null, ends_at: null, manager_link: 'https://adsmanager.facebook.com/x', preview: null }

  it('starts an ad only after a warning, and only for a product on sale', async () => {
    const user = userEvent.setup()
    shelf = { ...shelf, ad_channels: ['google', 'meta'] }
    change({ live: true, ad_spend_limit_cents: 5000 })
    mockApi.campaigns.mockResolvedValue([CAMPAIGN, { ...CAMPAIGN, id: 'k2', product_id: 'other', headline: 'Not this one' }])
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Meta ads' }))
    await user.type(await screen.findByLabelText('Budget per day (USD)'), '7.50')
    await user.click(screen.getByRole('button', { name: 'Create on Meta, paused' }))
    expect(mockApi.createCampaign).toHaveBeenCalledWith('planner-1', { provider: 'meta', daily_budget_cents: 750 })
    expect(screen.queryByText('Not this one')).toBeNull()
    expect(screen.getByText(/Moon lists/)).toBeTruthy()
    window.confirm.mockReturnValueOnce(false)
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(mockApi.launchCampaign).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(window.confirm.mock.lastCall[0]).toContain('$5.00 a day')
    expect(window.confirm.mock.lastCall[0]).toContain('$50.00')
    expect(mockApi.launchCampaign).toHaveBeenCalledWith('k1')
  })

  it('shows what a running ad costs and why Meta refused one', async () => {
    const user = userEvent.setup()
    shelf = { ...shelf, ad_channels: ['google', 'meta'] }
    change({ live: false })
    mockApi.campaigns.mockResolvedValue([
      { ...CAMPAIGN, status: 'running', ends_at: '2027-01-10T12:00:00+00:00', spend_cents: 1234, impressions: 900, clicks: 1, review: 'accepted' },
      { ...CAMPAIGN, id: 'k3', headline: 'Refused one', review: 'rejected', review_reasons: ['Personal attributes'], note: 'Stopped, because the product is not on sale.' }])
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Meta ads' }))
    expect(await screen.findByText(/Spent \$12\.34.*900 times shown.*1 click/)).toBeTruthy()
    expect(screen.getByText(/Personal attributes/)).toBeTruthy()
    expect(screen.getByText('Stopped, because the product is not on sale.')).toBeTruthy()
    expect(screen.queryByLabelText('Budget per day (USD)')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(mockApi.stopCampaign).toHaveBeenCalledWith('k1')
    await user.click(screen.getByRole('button', { name: 'Get the latest from Meta' }))
    expect(mockApi.syncCampaigns).toHaveBeenCalled()
  })

  it('offers Google next to Meta, with one limit for both', async () => {
    const user = userEvent.setup()
    shelf = { ...shelf, ad_channels: ['google'] }
    change({ live: true, ad_spend_limit_cents: 5000 })
    mockApi.campaigns.mockResolvedValue([
      { ...CAMPAIGN, status: 'running', total_budget_cents: 2000 },
      { ...CAMPAIGN, id: 'g1', provider: 'google', versions: { search: 1 }, headline: 'On Google', places: ['google'], max_click_cents: 75, interests: undefined, unknown_interests: undefined, audience_size: undefined }])
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Google ads' }))
    expect(await screen.findByText('Calm day planner | One page | Download it')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Ad 2' }))
    expect(screen.getByText('Plan one day | B | C')).toBeTruthy()
    expect(screen.getByText('daily planner pdf')).toBeTruthy()
    expect(screen.getByText(/\$30\.00 of the ad spend limit is free/)).toBeTruthy()
    expect(screen.queryByText('Your day')).toBeNull()
    await user.type(screen.getByLabelText('Budget per day (USD)'), '3')
    await user.click(screen.getByRole('button', { name: 'Create on Google, paused' }))
    expect(mockApi.createCampaign).toHaveBeenCalledWith('planner-1', { provider: 'google', daily_budget_cents: 300, max_click_cents: 100 })
    expect(screen.getByText(/at most \$0\.75 for one click/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(window.confirm.mock.lastCall[0]).toContain('$30.00')
    expect(mockApi.launchCampaign).toHaveBeenCalledWith('g1')
    await user.click(screen.getByRole('button', { name: 'Meta ads' }))
    expect(await screen.findByText(/Meta Ads is not connected yet/)).toBeTruthy()
  })
})
