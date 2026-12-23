function label({ agreed_cents: agreed, offered_cents: offered, declined }, service) {
  if (agreed) return service === 'active' ? 'Active' : 'Service stopped'
  if (declined) return 'Price declined'
  return offered ? 'Price sent, waiting for an answer' : 'Waiting for a price'
}

// A product or service is active, so we may sell leads for it, once its customer has accepted a price.
export default function ProductStatus({ price, service }) {
  return <span className="status-tag">{label(price, service)}</span>
}
