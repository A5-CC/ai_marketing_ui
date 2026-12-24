// Customers type these addresses, so only a normal web address becomes a link.
export default function WebLink({ url }) {
  return /^https?:\/\//i.test(url || '') ? <a href={url} target="_blank" rel="noopener noreferrer">{url}</a> : url || 'Not given'
}
