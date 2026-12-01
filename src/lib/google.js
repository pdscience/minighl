export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/business.manage',
]

const STAR_MAP = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }

export function buildGoogleAuthUrl({
  clientId = '',
  redirectUri = '',
  state = '',
  scopes = GOOGLE_SCOPES,
  loginHint = '',
} = {}) {
  const params = new URLSearchParams({
    client_id: String(clientId),
    redirect_uri: String(redirectUri),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    scope: (Array.isArray(scopes) ? scopes : GOOGLE_SCOPES).join(' '),
  })
  if (state) params.set('state', String(state))
  if (loginHint) params.set('login_hint', String(loginHint))
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

function param(params, key) {
  if (!params) return ''
  const value = typeof params.get === 'function' ? params.get(key) : params[key]
  return value == null ? '' : String(value)
}

export function parseOAuthCallback(params) {
  const error = param(params, 'error')
  if (error) {
    return { ok: false, error, errorDescription: param(params, 'error_description') }
  }
  const code = param(params, 'code')
  const state = param(params, 'state')
  if (!code) return { ok: false, error: 'missing_code' }
  return { ok: true, code, state }
}

export function reviewWriteUrl(placeId = '') {
  const id = String(placeId || '').trim()
  if (!id) return 'https://www.google.com/maps'
  return `https://search.google.com/local/writereview?place_id=${encodeURIComponent(id)}`
}

export function ratingValue(review = {}) {
  const raw = review.rating ?? review.starRating ?? 0
  if (typeof raw === 'number') return raw
  return STAR_MAP[String(raw || '').toUpperCase()] || 0
}

export function averageRating(reviews = []) {
  const values = (Array.isArray(reviews) ? reviews : [])
    .map(ratingValue)
    .filter((n) => n > 0)
  if (!values.length) return 0
  const sum = values.reduce((a, b) => a + b, 0)
  return Math.round((sum / values.length) * 10) / 10
}

export function formatReview(review = {}) {
  return {
    id: String(review.reviewId || review.name || ''),
    author: review.reviewer?.displayName || review.author || 'Cliente',
    rating: ratingValue(review),
    comment: String(review.comment || ''),
    createTime: review.createTime || review.updateTime || '',
    reply: review.reviewReply?.comment || review.reply || '',
  }
}

export function normalizeLocation(location = {}) {
  const addr = location.storefrontAddress || {}
  const lines = [addr.addressLines?.join(' '), addr.locality, addr.administrativeArea]
    .filter(Boolean)
  return {
    name: String(location.name || ''),
    title: String(location.title || location.locationName || 'Local'),
    placeId: String(location.metadata?.placeId || location.metadata?.place_id || ''),
    address: lines.join(', '),
  }
}

function addMinutes(iso, minutes) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() + minutes * 60000).toISOString()
}

function defaultStart() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(9, 0, 0, 0)
  return date.toISOString()
}

export function calendarEventFromCard(card = {}, {
  start = '',
  end = '',
  timeZone = 'America/Sao_Paulo',
  durationMinutes = 60,
} = {}) {
  const startISO = start || card.start || defaultStart()
  const endISO = end || card.end || addMinutes(startISO, durationMinutes)
  return {
    summary: String(card.title || (card.name ? `Consulta - ${card.name}` : 'Consulta agendada')),
    description: String(card.description || card.summary || card.service || ''),
    start: { dateTime: startISO, timeZone },
    end: { dateTime: endISO, timeZone },
  }
}

export function mapCalendarEventToCard(event = {}) {
  const start = event.start?.dateTime || event.start?.date || ''
  return {
    id: event.id ? `gcal-${event.id}` : `gcal-${Date.now()}`,
    name: event.summary || 'Compromisso',
    summary: event.description || '',
    phone: '',
    start,
    end: event.end?.dateTime || event.end?.date || '',
    htmlLink: event.htmlLink || '',
  }
}
