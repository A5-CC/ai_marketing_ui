export function money(cents, currency = 'usd') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format((cents || 0) / 100)
}

export function shortDate(value) {
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function count(number, name) {
  return `${number.toLocaleString('en-US')} ${name}${number === 1 ? '' : 's'}`
}

export function toCents(value) {
  return Math.round(Number(value || 0) * 100)
}

// For a number input: blank when there is no amount yet.
export function dollars(cents) {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2)
}
