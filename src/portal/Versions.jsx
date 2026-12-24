// Every change is kept, so an older version can come back.
export default function Versions({ product, part, name, busy, onUse }) {
  const now = product.versions[part]
  const latest = product.latest[part]
  if (!now || latest < 2) return null
  const step = (label, number) => <button className="link-button" type="button" disabled={busy || number < 1 || number > latest} aria-label={`${label} version of ${name.toLowerCase()}`} onClick={() => onUse(part, number)}>{label}</button>
  return <p className="versions">{name}: version {now} of {latest} {step('Older', now - 1)} {step('Newer', now + 1)}</p>
}
