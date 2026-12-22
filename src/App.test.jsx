// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { clearDraft, readDraft, writeDraft } from './onboarding'

const mockApi = vi.hoisted(() => ({
  usesCognito: true,
  getToken: vi.fn(), getEmail: vi.fn(), signup: vi.fn(), confirmSignup: vi.fn(),
  resendConfirmation: vi.fn(), login: vi.fn(), completeNewPassword: vi.fn(),
  forgotPassword: vi.fn(), confirmPasswordReset: vi.fn(), saveProfile: vi.fn(),
  billingStatus: vi.fn(), checkout: vi.fn(), billingPortal: vi.fn(), logout: vi.fn(),
  paymentMethod: vi.fn(), adminProducts: vi.fn(), adminCampaigns: vi.fn(),
  getIdeas: vi.fn(), getIdeaById: vi.fn(), searchMarket: vi.fn()
}))
vi.mock('./api', () => ({ api: mockApi }))

beforeEach(() => {
  vi.resetAllMocks()
  clearDraft()
  window.location.hash = '#signup'
  mockApi.usesCognito = true
  mockApi.getToken.mockReturnValue('')
  mockApi.getEmail.mockReturnValue('owner@example.com')
  mockApi.billingStatus.mockResolvedValue({ active: false, has_customer: false })
  mockApi.paymentMethod.mockResolvedValue({ has_card: false })
  mockApi.getIdeas.mockResolvedValue([])
  mockApi.adminProducts.mockResolvedValue([])
  mockApi.adminCampaigns.mockResolvedValue([])
  mockApi.saveProfile.mockResolvedValue({ saved: true })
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
    expect(screen.getByText('Credit or debit card')).toBeTruthy()
    expect(screen.getByText('Secure card entry through Stripe Checkout')).toBeTruthy()
    await user.type(screen.getByLabelText('Password', { exact: true }), 'ValidPassword1!')
    await user.type(screen.getByLabelText('Confirm password'), 'WrongPassword1!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByRole('alert').textContent).toMatch(/do not match/)
    expect(mockApi.signup).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Confirm password'), 'ValidPassword1!')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeTruthy()
    expect(JSON.stringify(window.sessionStorage)).not.toContain('ValidPassword1!')
    expect(readDraft().business_name).toBe('Acme')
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
    expect(JSON.stringify(window.sessionStorage)).not.toContain('ValidPassword1!')
  })
})

describe('billing gate', () => {
  beforeEach(() => { window.location.hash = '#portal'; mockApi.getToken.mockReturnValue('token') })

  it('does not render a dashboard until the backend reports an active subscription', async () => {
    const user = userEvent.setup()
    mockApi.billingStatus.mockResolvedValueOnce({ active: false, has_customer: true }).mockResolvedValue({ active: true, has_customer: true })
    render(<App />)
    expect(await screen.findByText('Subscription inactive')).toBeTruthy()
    expect(screen.queryByText('Client Ideas')).toBeNull()
    expect(screen.getByRole('button', { name: 'Manage billing' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Refresh status' }))
    expect(await screen.findByText('Subscription active')).toBeTruthy()
    expect(await screen.findByText('Client Ideas')).toBeTruthy()
  })

  it('allows an administrative company account without a card', async () => {
    mockApi.billingStatus.mockResolvedValue({ active: true, has_customer: false, admin: true })
    mockApi.getIdeas.mockResolvedValue([])
    render(<App />)
    expect(await screen.findByText(/Administrative access is enabled/)).toBeTruthy()
    expect(screen.queryByText('Add card securely')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Client Ideas')).toBeTruthy()
  })

  it('shows admin products even when campaign storage is unavailable', async () => {
    mockApi.billingStatus.mockResolvedValue({ active: true, has_customer: false, admin: true })
    mockApi.adminProducts.mockResolvedValue([{ id: 'p1', title: 'AI Resume Pack', category: 'Career', opportunity_score: 92 }])
    mockApi.adminCampaigns.mockRejectedValue(new Error('Campaign storage is unavailable.'))
    render(<App />)
    expect(await screen.findByRole('button', { name: /AI Resume Pack/ })).toBeTruthy()
    expect(screen.getByText('Campaign storage is unavailable.')).toBeTruthy()
  })

  it('fails closed on errors and invalid status, and allows retry', async () => {
    const user = userEvent.setup()
    mockApi.billingStatus.mockRejectedValueOnce(new Error('Billing service temporarily unavailable'))
      .mockResolvedValueOnce({ active: 'true', has_customer: true })
      .mockResolvedValue({ active: false, has_customer: false })
    render(<App />)
    expect(await screen.findByText(/Unable to verify billing status/)).toBeTruthy()
    expect(screen.queryByText('Client Ideas')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Refresh status' }))
    expect(await screen.findByText(/billing status response is invalid/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Refresh status' }))
    expect(await screen.findByText('Subscription inactive')).toBeTruthy()
  })

  it('retains failed profile saves, blocks redirects, and retries with the exact authenticated profile', async () => {
    const user = userEvent.setup()
    const draft = { email: 'owner@example.com', business_name: 'Acme', website_url: 'https://example.com', product_url: 'https://example.com/p', description: 'Details' }
    writeDraft(draft)
    mockApi.saveProfile.mockRejectedValueOnce(new Error('Storage unavailable')).mockResolvedValueOnce({ saved: true })
    render(<App />)
    expect(await screen.findByText(/Could not save your business details/)).toBeTruthy()
    expect(readDraft()).toEqual(draft)
    expect(screen.getByRole('button', { name: 'Add card securely' }).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Retry saving details' }))
    await waitFor(() => expect(readDraft()).toBeNull())
    expect(mockApi.saveProfile).toHaveBeenLastCalledWith({ business_name: 'Acme', website_url: 'https://example.com', product_url: 'https://example.com/p', description: 'Details' })
    expect(screen.getByRole('button', { name: 'Add card securely' }).disabled).toBe(false)
  })

  it('never sends a pending profile to a different account', async () => {
    writeDraft({ ...readDraft(), email: 'other@example.com', business_name: 'Other', website_url: 'https://example.com', product_url: 'https://example.com/p', description: 'Private' })
    render(<App />)
    expect(await screen.findByText(/will not be sent to this account/)).toBeTruthy()
    expect(mockApi.saveProfile).not.toHaveBeenCalled()
  })
})