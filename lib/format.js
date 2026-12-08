const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const FULL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function formatDay(date) {
  return date ? DAY.format(new Date(date)) : ''
}

export function formatDate(date) {
  return date ? FULL.format(new Date(date)) : ''
}

export function formatRange(range) {
  return range ? `${DAY.format(range.from)} – ${DAY.format(range.to)}` : ''
}

export function formatNumber(n) {
  return typeof n === 'number' ? n.toLocaleString('en-GB') : '–'
}

export function signed(n) {
  return n > 0 ? `+${n.toLocaleString('en-GB')}` : n.toLocaleString('en-GB')
}

export function seriesFormat(a, b) {
  return Math.max(a ?? 0, b ?? 0) >= 4 ? 'Bo7' : 'Bo5'
}
