import { getIntegrations } from './config.js'

function bridgeHeaders() {
  const token = getIntegrations().whatsapp.bridgeToken
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function bridgeBase() {
  const c = getIntegrations().whatsapp
  return String(c.bridgeUrl || '').replace(/\/$/, '')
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

export async function getBridgeCampaigns(org) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns?org=${encodeURIComponent(org)}`, {
      headers: bridgeHeaders(),
    })
    const json = await parse(response)
    if (!response.ok) return { ok: false, campaigns: [], error: json?.error || `HTTP ${response.status}` }
    return { ok: true, campaigns: json?.campaigns || [] }
  } catch (error) {
    return { ok: false, campaigns: [], error: error?.message || 'network-error' }
  }
}

export async function createBridgeCampaign(payload) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify(payload),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function updateBridgeCampaign(id, patch) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: bridgeHeaders(),
      body: JSON.stringify(patch),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function getBridgeCampaignContacts(campaignId) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns/${encodeURIComponent(campaignId)}/contacts`, {
      headers: bridgeHeaders(),
    })
    const json = await parse(response)
    if (!response.ok) return { ok: false, contacts: [], error: json?.error || `HTTP ${response.status}` }
    return { ok: true, contacts: json?.contacts || [] }
  } catch (error) {
    return { ok: false, contacts: [], error: error?.message || 'network-error' }
  }
}

export async function getBridgeCampaignLogs(campaignId) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns/${encodeURIComponent(campaignId)}/logs`, {
      headers: bridgeHeaders(),
    })
    const json = await parse(response)
    if (!response.ok) return { ok: false, logs: [], summary: {}, error: json?.error || `HTTP ${response.status}` }
    return { ok: true, logs: json?.logs || [], summary: json?.summary || {} }
  } catch (error) {
    return { ok: false, logs: [], summary: {}, error: error?.message || 'network-error' }
  }
}

export async function pauseBridgeCampaign(id) {
  return toggleBridgeCampaign(id, 'pause')
}

export async function resumeBridgeCampaign(id) {
  return toggleBridgeCampaign(id, 'resume')
}

export async function cancelBridgeCampaign(id) {
  return toggleBridgeCampaign(id, 'cancel')
}

async function toggleBridgeCampaign(id, action) {
  const base = bridgeBase()
  if (!base) return noBridge()
  try {
    const response = await fetch(`${base}/campaigns/${encodeURIComponent(id)}/${action}`, {
      method: 'POST',
      headers: bridgeHeaders(),
    })
    const json = await parse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export function isCampaignsConfigured() {
  return Boolean(bridgeBase() && getIntegrations().whatsapp.bridgeToken)
}
