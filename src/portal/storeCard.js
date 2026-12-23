import { api } from '../api'
import { confirmWithBank } from '../CardEntry'

export async function storeCard(paymentMethodId) {
  const result = await api.saveCard(paymentMethodId)
  if (result.status !== 'requires_action') return result.card
  const setupIntentId = await confirmWithBank(result.client_secret)
  return (await api.confirmCard(setupIntentId)).card
}
