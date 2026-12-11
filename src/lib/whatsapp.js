import { getIntegrations, updateIntegrations } from './config.js'

const PROVIDER_BASES = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  together: 'https://api.together.xyz/v1',
}

export function getWhatsAppConfig() {
  return getIntegrations().whatsapp
}

export function configureWhatsApp(patch) {
  return updateIntegrations({ whatsapp: patch })
}

export function bridgeBase() {
  return String(getWhatsAppConfig().bridgeUrl || '').replace(/\/$/, '')
}

function bridgeHeaders() {
  const c = getWhatsAppConfig()
  return {
    'Content-Type': 'application/json',
    ...(c.bridgeToken ? { Authorization: `Bearer ${c.bridgeToken}` } : {}),
  }
}

export function isWhatsAppConfigured() {
  const c = getWhatsAppConfig()
  if (bridgeBase()) return true
  if (c.provider === 'meta') return Boolean(c.phoneId && c.token)
  return Boolean(c.apiUrl && c.apiKey && c.instance)
}

export function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`
  return digits
}

// Destino de envio: preserva JID do WhatsApp (ex.: "556196911526@s.whatsapp.net")
// para contatos telefônicos normais; para números comuns, normaliza para dígitos
// com DDI. Um JID LID ("247326195101710@lid") não é um número de telefone
// válido para envio — a Evolution não consegue entregar a ele. Nesse caso,
// extrai os dígitos antes do "@" e normaliza com DDI.
export function phoneTarget(phone) {
  const raw = String(phone || '').trim()
  if (!raw) return ''
  if (raw.includes('@')) {
    // JID LID: "247326195101710@lid" -> extrai os dígitos antes do "@"
    const beforeAt = raw.split('@')[0]
    if (raw.includes('@lid')) return normalizePhone(beforeAt)
    // JID telefônico comum (@s.whatsapp.net): preserva como está
    return raw
  }
  return normalizePhone(raw)
}

async function parseResponse(response) {
  const text = await response.text()
  try {
    return text ? JSON.parse(text) : {}
  } catch {
    return { raw: text }
  }
}

function headers(extra = {}) {
  const c = getWhatsAppConfig()
  return {
    'Content-Type': 'application/json',
    ...(c.apiKey ? { apikey: c.apiKey, Authorization: `Bearer ${c.apiKey}` } : {}),
    ...extra,
  }
}

async function evolutionRequest(path, { method = 'GET', body } = {}) {
  const c = getWhatsAppConfig()
  const url = `${c.apiUrl.replace(/\/$/, '')}${path}`
  const response = await fetch(url, {
    method,
    headers: headers(),
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const json = await parseResponse(response)
  if (!response.ok) {
    const message = json?.message || json?.error || `HTTP ${response.status}`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }
  return json
}

export async function sendText(phone, text, options = {}) {
  const c = getWhatsAppConfig()
  if (!isWhatsAppConfigured()) return { ok: false, reason: 'not-configured' }
  const number = phoneTarget(phone)
  const body = String(text || '').trim()
  if (!number || !body) return { ok: false, reason: 'invalid-input' }
  const instance = options.instance || c.instance

  try {
    if (bridgeBase()) {
      try {
        const response = await fetch(`${bridgeBase()}/send`, {
          method: 'POST',
          headers: bridgeHeaders(),
          body: JSON.stringify({ phone: number, text: body }),
        })
        const json = await parseResponse(response)
        if (response.ok && json?.ok !== false) {
          return { ok: true, provider: 'bridge', status: response.status, id: json?.id }
        }
        if (response.status >= 400) {
          return { ok: false, provider: 'bridge', reason: json?.error || `HTTP ${response.status}` }
        }
      } catch {
      }
    }

    if (c.provider === 'meta') {
      const response = await fetch(`https://graph.facebook.com/v21.0/${c.phoneId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.token}` },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: number,
          type: 'text',
          text: { body, preview_url: false },
        }),
      })
      const json = await parseResponse(response)
      return { ok: response.ok, provider: 'meta', status: response.status, id: json?.messages?.[0]?.id, error: response.ok ? null : json?.error?.message }
    }

    const json = await evolutionRequest(`/message/sendText/${encodeURIComponent(instance)}`, {
      method: 'POST',
      body: {
        number,
        text: body,
        options: { delay: 600, presence: 'composing' },
      },
    })
    return { ok: true, provider: 'evolution', status: 200, id: json?.key?.id }
  } catch (error) {
    return { ok: false, provider: c.provider, reason: error?.message || 'network-error' }
  }
}

function mediaKind(type = '') {
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('video/')) return 'video'
  if (type.startsWith('audio/')) return 'audio'
  return 'document'
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = () => reject(new Error('falha ao ler arquivo'))
    reader.readAsDataURL(file)
  })
}

export async function sendMedia(phone, file, caption = '') {
  const c = getWhatsAppConfig()
  if (!isWhatsAppConfigured()) return { ok: false, reason: 'not-configured' }
  const number = phoneTarget(phone)
  if (!number || !file) return { ok: false, reason: 'invalid-input' }

  try {
    const media = await fileToBase64(file)
    const payload = {
      phone: number,
      media,
      mediatype: mediaKind(file.type),
      mimetype: file.type || 'application/octet-stream',
      fileName: file.name || 'arquivo',
      caption: String(caption || ''),
    }

    if (bridgeBase()) {
      const response = await fetch(`${bridgeBase()}/send-media`, {
        method: 'POST',
        headers: bridgeHeaders(),
        body: JSON.stringify(payload),
      })
      const json = await parseResponse(response)
      if (response.ok && json?.ok !== false) {
        return { ok: true, provider: 'bridge', id: json?.id }
      }
      return { ok: false, provider: 'bridge', reason: json?.error || `HTTP ${response.status}` }
    }

    if (c.provider === 'meta') {
      return { ok: false, reason: 'midia-nao-suportada-meta' }
    }

    const response = await fetch(`${c.apiUrl.replace(/\/$/, '')}/message/sendMedia/${encodeURIComponent(c.instance)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: c.apiKey },
      body: JSON.stringify({
        number,
        media,
        mediatype: mediaKind(file.type),
        mimetype: file.type || 'application/octet-stream',
        fileName: file.name || 'arquivo',
        caption: String(caption || ''),
      }),
    })
    const json = await parseResponse(response)
    return { ok: response.ok, provider: 'evolution', id: json?.key?.id }
  } catch (error) {
    return { ok: false, reason: error?.message || 'network-error' }
  }
}

export async function checkConnection() {
  const c = getWhatsAppConfig()
  if (!isWhatsAppConfigured()) return { ok: false, state: 'not-configured', label: 'Não configurado' }

  if (bridgeBase()) {
    try {
      const response = await fetch(`${bridgeBase()}/status`, { headers: bridgeHeaders() })
      const json = await parseResponse(response)
      if (!response.ok) return { ok: false, state: 'error', label: json?.error || `Bridge HTTP ${response.status}` }
      const evo = json?.evolution || {}
      const ai = json?.ai || {}
      const state = evo.configured ? evo.state : 'bridge'
      return {
        ok: state === 'open',
        state,
        label: evo.configured ? evo.label : 'Bridge ativo — configure EVOLUTION_* no servidor',
        bridge: true,
        aiConfigured: Boolean(ai.configured),
        aiLabel: ai.configured ? `${ai.provider}/${ai.model}` : 'IA não configurada no servidor',
      }
    } catch {
      return { ok: false, state: 'bridge-offline', label: 'Bridge local indisponível — rode npm run bridge' }
    }
  }

  try {
    if (c.provider === 'meta') {
      const response = await fetch(`https://graph.facebook.com/v21.0/${c.phoneId}?fields=verified_name`, {
        headers: { Authorization: `Bearer ${c.token}` },
      })
      const json = await parseResponse(response)
      const ok = response.ok && Boolean(json?.id)
      return { ok, state: ok ? 'open' : 'close', label: ok ? `Conectado${json.verified_name ? ` · ${json.verified_name}` : ''}` : 'Token ou número inválido' }
    }

    const json = await evolutionRequest(`/instance/connectionState/${encodeURIComponent(c.instance)}`)
    const state = String(json?.state || json?.instance?.state || json?.connectionState || 'unknown').toLowerCase()
    const labels = {
      open: 'WhatsApp conectado',
      connecting: 'Conectando…',
      close: 'Desconectado — leia o QR Code',
      qrcode: 'Aguardando leitura do QR Code',
      unknown: 'Estado desconhecido',
    }
    return { ok: state === 'open', state, label: labels[state] || state }
  } catch (error) {
    return { ok: false, state: 'error', label: error?.message || 'Falha ao consultar a API' }
  }
}

export async function getQRCode() {
  const c = getWhatsAppConfig()
  if (bridgeBase()) {
    try {
      const response = await fetch(`${bridgeBase()}/qr`, { headers: bridgeHeaders() })
      const json = await parseResponse(response)
      if (response.ok && json?.qrcode) return { ok: true, qrcode: json.qrcode }
      return { ok: false, error: json?.error || `Bridge HTTP ${response.status}` }
    } catch {
      return { ok: false, error: 'Bridge local indisponível — rode npm run bridge' }
    }
  }
  if (c.provider !== 'evolution' || !isWhatsAppConfigured()) {
    return { ok: false, error: 'QR Code disponível apenas para Evolution API' }
  }
  try {
    const json = await evolutionRequest(`/instance/qrcode/${encodeURIComponent(c.instance)}`)
    const qrcode = json?.qrcode?.code || json?.qrcode || json?.code || json?.base64 || json?.image || ''
    if (!qrcode) return { ok: false, error: 'QR Code indisponível — a instância pode já estar conectada' }
    return { ok: true, qrcode: String(qrcode).startsWith('data:') ? qrcode : `data:image/png;base64,${qrcode}` }
  } catch (error) {
    return { ok: false, error: error?.message || 'Falha ao buscar QR Code' }
  }
}

const WEBHOOK_EVENTS = [
  'MESSAGES_UPSERT',
  'MESSAGES_UPDATE',
  'SEND_MESSAGE',
  'CONNECTION_UPDATE',
  'QRCODE_UPDATED',
]

export async function configureWebhook(url) {
  const c = getWhatsAppConfig()
  let target = String(url || c.webhookUrl || '').trim()
  if (target && c.bridgeToken && !target.includes('token=')) {
    target += `${target.includes('?') ? '&' : '?'}token=${encodeURIComponent(c.bridgeToken)}`
  }
  if (c.provider !== 'evolution' || !target) {
    return { ok: false, error: 'Informe a URL do webhook (Evolution API)' }
  }
  const payload = {
    webhook: { url: target, events: WEBHOOK_EVENTS, webhook_by_events: false },
    enabled: true,
  }
  const attempts = [
    () => evolutionRequest(`/instance/webhook/${encodeURIComponent(c.instance)}`, { method: 'POST', body: payload }),
    () => evolutionRequest(`/webhook/set/${encodeURIComponent(c.instance)}`, { method: 'POST', body: { url: target, events: WEBHOOK_EVENTS, enabled: true } }),
  ]
  let lastError = null
  for (const attempt of attempts) {
    try {
      await attempt()
      configureWhatsApp({ webhookUrl: target })
      return { ok: true, url: target, events: WEBHOOK_EVENTS }
    } catch (error) {
      lastError = error
    }
  }
  return { ok: false, error: lastError?.message || 'Falha ao configurar webhook' }
}

export async function fetchInstances() {
  const c = getWhatsAppConfig()
  if (c.provider !== 'evolution' || !c.apiUrl || !c.apiKey) return []
  try {
    const json = await evolutionRequest('/instance/fetchInstances')
    return Array.isArray(json) ? json : json?.instances || []
  } catch {
    return []
  }
}

export async function createInstance(name) {
  const c = getWhatsAppConfig()
  const instanceName = String(name || c.instance || '').trim()
  if (c.provider !== 'evolution' || !c.apiUrl || !c.apiKey || !instanceName) {
    return { ok: false, error: 'Informe URL, API Key e nome da instância' }
  }
  try {
    await evolutionRequest('/instance/create', {
      method: 'POST',
      body: {
        instanceName,
        token: c.apiKey,
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
      },
    })
    configureWhatsApp({ instance: instanceName })
    return { ok: true, instance: instanceName }
  } catch (error) {
    return { ok: false, error: error?.message || 'Falha ao criar instância' }
  }
}

export async function getAutoReplyStatus() {
  const bridge = bridgeBase()
  if (!bridge) return { ok: false, reason: 'bridge-not-configured' }
  try {
    const response = await fetch(`${bridge}/auto-reply/status`, { headers: bridgeHeaders() })
    const json = await parseResponse(response)
    if (!response.ok || json?.ok === false) return { ok: false, error: json?.error || `HTTP ${response.status}` }
    return { ok: true, ...json }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function configureAutoReply(patch = {}) {
  const bridge = bridgeBase()
  if (!bridge) return { ok: false, error: 'Bridge não configurado' }
  try {
    const response = await fetch(`${bridge}/auto-reply/config`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify(patch),
    })
    const json = await parseResponse(response)
    if (!response.ok || json?.ok === false) return { ok: false, error: json?.error || `HTTP ${response.status}` }
    return { ok: true, ...json }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function pauseAutoReply(phone, minutes = 60) {
  const bridge = bridgeBase()
  if (!bridge || !phone) return { ok: false, reason: 'not-configured' }
  try {
    const response = await fetch(`${bridge}/auto-reply/pause`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify({ phone: normalizePhone(phone), minutes }),
    })
    const json = await parseResponse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function testAutoReply(text) {
  const bridge = bridgeBase()
  if (!bridge) return { ok: false, error: 'Bridge não configurado' }
  try {
    const response = await fetch(`${bridge}/auto-reply/test`, {
      method: 'POST',
      headers: bridgeHeaders(),
      body: JSON.stringify({ text }),
    })
    const json = await parseResponse(response)
    return { ...json, ok: response.ok && json?.ok !== false }
  } catch (error) {
    return { ok: false, error: error?.message || 'network-error' }
  }
}

export async function fetchBridgeMessages(since = 0) {
  const c = getWhatsAppConfig()
  const bridge = String(c.bridgeUrl || '').replace(/\/$/, '')
  if (!bridge) return { ok: false, reason: 'bridge-not-configured', messages: [] }
  try {
    const response = await fetch(`${bridge}/messages?since=${encodeURIComponent(since)}`, {
      headers: c.bridgeToken ? { Authorization: `Bearer ${c.bridgeToken}` } : {},
    })
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}`, messages: [] }
    const json = await parseResponse(response)
    const rows = Array.isArray(json) ? json : json?.messages || []
    const messages = rows
      .filter((m) => !m?.fromMe && !m?.from_me && (m?.text || m?.body || m?.content))
      .map((m) => ({
        id: m.id || `${m.timestamp || Date.now()}-${Math.random()}`,
        name: m.name || m.pushName || m.sender || 'Contato WhatsApp',
        phone: m.phone || m.number || m.from || '',
        text: String(m.text || m.body || m.content || ''),
        timestamp: Number(m.timestamp || m.time || Date.now()),
      }))
    return { ok: true, messages }
  } catch (error) {
    return { ok: false, reason: error?.message || 'network-error', messages: [] }
  }
}
