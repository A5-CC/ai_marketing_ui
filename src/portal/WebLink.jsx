// These addresses come from customers or from a web search, so only a normal web address becomes a link.
export default function WebLink({ url, children = url, ...more }) {
  return /^https?:\/\//i.test(url || '') ? <a {...more} href={url} target="_blank" rel="noopener noreferrer">{children}</a> : children || 'Not given'
}
