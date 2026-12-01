import { getIntegrations } from './config.js'
import { bridgeBase } from './whatsapp.js'

function bridgeHeaders() {
  const token = getIntegrations().whatsapp.bridgeToken
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function parse(response) {
  const text = await response.text()
  try {
    return text ? JSON.parse(text) : {}
  } catch {
    return { raw: text }
  }
}

function noBridge() {
  return { ok: false, error: 'Bridge local não configurado — rode npm run bridge' }
}

export function googleAuthStartUrl(org) {
  const base = bridgeBase()
  if (!base) return { ok: false, error: 'Bridge local não configurado' }
  const token = getIntegrations().whatsapp.bridgeToken
  const params = new URLSearchParams({ org: String(org || '') })
  if (token) params.set('token', token)
  return { ok: true, url: `${base}/google/auth/start?${params.toString()}` }
}

export async function getGoogleStatus(org) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/google/status?org=${encodeURIComponent(org)}`, { headers: bridgeHeaders() })
    const json = await parse(response)
    if (!response.ok) return { ok: false, connected: false, error: json?.error || `HTTP ${response.status}` }
    return { ok: true, connected: false, ...json }
  } catch (error) {
    return { ok: false, connected: false, error: error?.message || 'network-error' }
  }
}

export async function disconnectGoogle(org) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/google/disconnect`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify({ org }),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function createCalendarEvent(org, event) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/google/calendar/events`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify({ org, event }),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function listCalendarEvents(org, { timeMin = '', timeMax = '' } = {}) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const params = new URLSearchParams({ org })
    if (timeMin) params.set('timeMin', timeMin)
    if (timeMax) params.set('timeMax', timeMax)
    const response = await fetch(`${base}/google/calendar/events?${params.toString()}`, { headers: bridgeHeaders() })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false, events: json?.events || [] }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error', events: [] }
  }
}

export async function listBusinessLocations(org) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/google/business/locations?org=${encodeURIComponent(org)}`, { headers: bridgeHeaders() })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false, locations: json?.locations || [] }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error', locations: [] }
  }
}

export async function listBusinessReviews(org, location) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const params = new URLSearchParams({ org, location })
    const response = await fetch(`${base}/google/business/reviews?${params.toString()}`, { headers: bridgeHeaders() })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false, reviews: json?.reviews || [] }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error', reviews: [] }
  }
}

export async function replyBusinessReview(org, { location, reviewId, comment }) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/google/business/reviews/reply`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify({ org, location, reviewId, comment }),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}
