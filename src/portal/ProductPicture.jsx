import { useEffect, useState } from 'react'
import { api } from '../api'

// A version of a picture never changes, so each one is fetched once.
const kept = new Map()

function load(productId, path) {
  const key = `${productId}/${path}`
  if (!kept.has(key)) {
    kept.set(key, api.productFile(productId, path).then((file) => URL.createObjectURL(file)).catch((error) => { kept.delete(key); throw error }))
  }
  return kept.get(key)
}

// Pictures need the login, which a plain image address cannot carry.
export default function ProductPicture({ product, name, alt }) {
  const [shown, setShown] = useState(null)
  const path = `pictures/${name}?${(name in product.versions ? [name] : ['content', 'cover']).map((part) => `${part}=${product.versions[part]}`).join('&')}`

  useEffect(() => {
    let active = true
    load(product.id, path).then((url) => active && setShown({ path, url })).catch(() => {})
    return () => { active = false }
  }, [product.id, path])

  return shown?.path === path ? <img className="product-picture" src={shown.url} alt={alt} /> : <span className="product-picture waiting" role="img" aria-label={`${alt} (loading)`} />
}

export async function saveFile(productId, path, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await api.productFile(productId, path))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
