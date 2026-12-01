const STORAGE_KEY = 'mini-ghl-integrations-v1'
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {}

function defaults() {
  return {
    whatsapp: {
      provider: env.VITE_WHATSAPP_PROVIDER || 'evolution',
      apiUrl: env.VITE_WHATSAPP_API_URL || '',
      apiKey: env.VITE_WHATSAPP_API_KEY || '',
      instance: env.VITE_WHATSAPP_INSTANCE || '',
      phoneId: env.VITE_WHATSAPP_PHONE_ID || '',
      token: env.VITE_WHATSAPP_TOKEN || '',
      webhookUrl: env.VITE_WHATSAPP_WEBHOOK_URL || '',
      bridgeUrl: env.VITE_WHATSAPP_BRIDGE_URL || '',
      bridgeToken: env.VITE_WHATSAPP_BRIDGE_TOKEN || '',
    },
    ai: {
      provider: env.VITE_AI_PROVIDER || 'openai',
      apiKey: env.VITE_AI_API_KEY || '',
      model: env.VITE_AI_MODEL || '',
      baseUrl: env.VITE_AI_BASE_URL || '',
    },
  }
}

export function mergeSavedConfig(base, saved = {}) {
  const mergedWhatsapp = { ...base.whatsapp, ...(saved.whatsapp || {}) }
  const mergedAi = { ...base.ai, ...(saved.ai || {}) }
  if (!mergedWhatsapp.bridgeToken && base.whatsapp.bridgeToken) {
    mergedWhatsapp.bridgeToken = base.whatsapp.bridgeToken
  }
  if (!mergedAi.apiKey && base.ai.apiKey) {
    mergedAi.apiKey = base.ai.apiKey
  }
  return { whatsapp: mergedWhatsapp, ai: mergedAi }
}

function read() {
  const base = defaults()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    return mergeSavedConfig(base, JSON.parse(raw) || {})
  } catch {
    return base
  }
}

let current = read()
const listeners = new Set()

export function getIntegrations() {
  return current
}

export function getIntegrationSnapshot() {
  return JSON.parse(JSON.stringify(current))
}

export function updateIntegrations(patch = {}) {
  current = {
    whatsapp: { ...current.whatsapp, ...(patch.whatsapp || {}) },
    ai: { ...current.ai, ...(patch.ai || {}) },
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
  }
  listeners.forEach((fn) => {
    try { fn(current) } catch { }
  })
  return current
}

export function resetIntegrations() {
  current = defaults()
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
  }
  listeners.forEach((fn) => {
    try { fn(current) } catch { }
  })
  return current
}

export function onIntegrationsChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function maskSecret(value) {
  const text = String(value || '')
  if (!text) return ''
  if (text.length <= 8) return '••••'
  return `${text.slice(0, 4)}••••${text.slice(-4)}`
}
