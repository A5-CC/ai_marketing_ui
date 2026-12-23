import { useState } from 'react'
import { loadStripe } from '@stripe/stripe-js/pure'
import { CardElement, Elements, useElements, useStripe } from '@stripe/react-stripe-js'
import Dialog from './Dialog'
import stripeLogo from './assets/stripe.svg'

const PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || ''
let stripePromise = null

export const cardEntryEnabled = PUBLISHABLE_KEY.startsWith('pk_')

function getStripe() {
  if (!stripePromise) {
    stripePromise = loadStripe(PUBLISHABLE_KEY).catch(() => {
      stripePromise = null
      return null
    })
  }
  return stripePromise
}

const cardOptions = {
  style: {
    base: { color: '#111', fontFamily: 'Roboto, sans-serif', fontSize: '16px', '::placeholder': { color: '#777' } },
    invalid: { color: '#b00020' }
  }
}

// Some banks ask the cardholder to approve a card. Stripe shows that step over this page.
export async function confirmWithBank(clientSecret) {
  const stripe = await getStripe()
  if (!stripe) throw new Error('The secure card form could not be loaded. Please try again.')
  const { error, setupIntent } = await stripe.confirmCardSetup(clientSecret)
  if (error) throw new Error(error.message || 'Your bank did not approve this card.')
  return setupIntent.id
}

export function StripeMark() {
  return <span className="stripe-mark">Powered by <img src={stripeLogo} alt="Stripe" /></span>
}

function CardForm({ billingDetails, onCard, submitLabel }) {
  const stripe = useStripe()
  const elements = useElements()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    // This form can sit above another form on the page, which must not be submitted too.
    event.stopPropagation()
    setError('')
    setBusy(true)
    try {
      const { error: problem, paymentMethod } = await stripe.createPaymentMethod({ type: 'card', card: elements.getElement(CardElement), billing_details: billingDetails })
      if (problem) throw new Error(problem.message || 'Please check your card details.')
      await onCard({ id: paymentMethod.id, brand: paymentMethod.card.brand, last4: paymentMethod.card.last4 })
    } catch (err) {
      setError(err.message || 'Your card could not be added. Please try again.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="card-entry-input"><CardElement options={cardOptions} /></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="solid-button wide" type="submit" disabled={!stripe || busy}>{busy ? 'Adding card…' : submitLabel}</button>
    </form>
  )
}

// Stripe's own fields inside a pop-in on our page: card numbers never reach this app or its API.
export default function CardDialog({ billingDetails, onCard, onClose, submitLabel = 'Add card' }) {
  return (
    <Dialog title="Your card" onClose={onClose}>
      <Elements stripe={getStripe()}><CardForm billingDetails={billingDetails} onCard={onCard} submitLabel={submitLabel} /></Elements>
      <p className="fine-print">By adding your card, you allow Atom 5 Engineering to charge it for each lead we send you, at the price you accept in the portal, until you stop the service.</p>
      <StripeMark />
    </Dialog>
  )
}
