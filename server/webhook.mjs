import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { handleGoogleRequest, googleConfigured } from './google.mjs'
import { handleCampaignsRequest, startCampaignWorker, stopCampaignWorker, supabaseReady } from './campaigns.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.join(__dirname, '.bridge-data.json')
const PORT = Number(process.env.BRIDGE_PORT || 4300)
const HOST = process.env.BRIDGE_HOST || '127.0.0.1'
const TOKEN = process.env.BRIDGE_TOKEN || ''
const MAX_MESSAGES = 2000
const MAX_BODY_BYTES = 1_000_000

// Rate limiting: max 10 mensagens por minuto por IP/telefone
const RATE_LIMIT_WINDOW = 60 * 1000 // 1 minuto
const RATE_LIMIT_MAX = 10
const rateLimitMap = new Map() // chave: "ip:phone" -> { count, resetAt }

function rateLimitCheck(identifier) {
  const now = Date.now()
  const entry = rateLimitMap.get(identifier)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + RATE_LIMIT_WINDOW })
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1 }
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((entry.resetAt - now) / 1000) }
  }
  entry.count++
  return { allowed: true, remaining: RATE_LIMIT_MAX - entry.count }
}

const EVO = {
  url: String(process.env.EVOLUTION_URL || process.env.VITE_WHATSAPP_API_URL || '').replace(/\/$/, ''),
  key: process.env.EVOLUTION_API_KEY || process.env.VITE_WHATSAPP_API_KEY || '',
  instance: process.env.EVOLUTION_INSTANCE || process.env.VITE_WHATSAPP_INSTANCE || '',
}

const AI_BASES = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  together: 'https://api.together.xyz/v1',
}
const AI_DEFAULT_MODELS = {
  openai: 'gpt-4o-mini',
  deepseek: 'deepseek-chat',
  openrouter: 'openai/gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  gemini: 'gemini-3.8-flash',
  together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
}

const AI = {
  provider: process.env.AI_PROVIDER || process.env.VITE_AI_PROVIDER || 'openai',
  key: process.env.AI_API_KEY || process.env.VITE_AI_API_KEY || '',
  model: process.env.AI_MODEL || process.env.VITE_AI_MODEL || '',
  baseUrl: String(process.env.AI_BASE_URL || process.env.VITE_AI_BASE_URL || '').replace(/\/$/, ''),
}

let messages = []
try {
  const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
  if (Array.isArray(saved)) messages = saved.slice(-MAX_MESSAGES)
} catch {
}

function persist() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(messages.slice(-MAX_MESSAGES), null, 2))
  } catch (error) {
    console.error('[bridge] falha ao persistir:', error.message)
  }
}

const AUTO_FILE = path.join(__dirname, '.auto-reply-state.json')
const APP_PRESENCE_MS = Number(process.env.AUTO_REPLY_APP_PRESENCE_MS || 15000)

function phoneDigits(value) {
  return String(value || '').replace(/\D/g, '')
}

function parsePhoneList(value) {
  return String(value || '')
    .split(/[,;\s]+/)
    .map((phone) => phoneDigits(phone))
    .filter(Boolean)
}

const autoEnv = {
  enabled: String(process.env.AUTO_REPLY || '').toLowerCase() === 'true',
  dryRun: String(process.env.AUTO_REPLY_DRY_RUN || '').toLowerCase() === 'true',
  allContacts: String(process.env.AUTO_REPLY_ALL || '').toLowerCase() === 'true',
  allowlist: parsePhoneList(process.env.AUTO_REPLY_ALLOWLIST),
  prompt: String(process.env.AUTO_REPLY_PROMPT || ''),
  assistantName: String(process.env.AUTO_REPLY_NAME || 'Assistente'),
  delayMs: Number(process.env.AUTO_REPLY_DELAY_MS || 1500),
  cooldownSeconds: Number(process.env.AUTO_REPLY_COOLDOWN_SECONDS || 45),
  maxPerDay: Number(process.env.AUTO_REPLY_MAX_PER_DAY || 30),
  ignoreOlderThanSeconds: Number(process.env.AUTO_REPLY_MAX_AGE_SECONDS || 600),
  pollMs: Number(process.env.AUTO_REPLY_POLL_MS || 5000),
}

let autoSaved = {}
try {
  autoSaved = JSON.parse(fs.readFileSync(AUTO_FILE, 'utf8')) || {}
} catch {
}

const autoConfig = { ...autoEnv, ...(autoSaved.config || {}) }
if (process.env.AUTO_REPLY !== undefined) autoConfig.enabled = autoEnv.enabled
if (process.env.AUTO_REPLY_DRY_RUN !== undefined) autoConfig.dryRun = autoEnv.dryRun

const autoSeen = new Set(Array.isArray(autoSaved.seen) ? autoSaved.seen.map(String) : [])
const autoPaused = { ...(autoSaved.paused || {}) }
const autoDaily = { ...(autoSaved.daily || {}) }
let autoBaseline = Boolean(autoSaved.baseline)
let lastAppActivity = 0
let autoBusy = false
let autoTimer = null
const autoStats = { replies: 0, skipped: 0, errors: 0, lastReplyAt: 0, lastError: '' }

function persistAuto() {
  try {
    fs.writeFileSync(AUTO_FILE, JSON.stringify({
      config: autoConfig,
      seen: [...autoSeen].slice(-4000),
      paused: autoPaused,
      daily: autoDaily,
      baseline: autoBaseline,
    }, null, 2))
  } catch (error) {
    console.error('[auto-reply] falha ao persistir:', error.message)
  }
}

function samePhone(a, b) {
  const x = phoneDigits(a)
  const y = phoneDigits(b)
  if (!x || !y) return false
  if (x === y) return true
  const size = Math.min(x.length, y.length)
  return size >= 8 && x.slice(-9) === y.slice(-9)
}

function autoPhoneAllowed(phone) {
  if (autoConfig.allContacts) return true
  const list = Array.isArray(autoConfig.allowlist) ? autoConfig.allowlist : []
  return list.some((entry) => samePhone(entry, phone))
}

function autoToday() {
  return new Date().toISOString().slice(0, 10)
}

function autoDayEntry(phone) {
  const key = phoneDigits(phone)
  const entry = autoDaily[key]
  if (!entry || entry.date !== autoToday()) return { date: autoToday(), count: 0, lastAt: 0 }
  return entry
}

function autoDailyCount(phone) {
  return autoDayEntry(phone).count || 0
}

function autoBumpDaily(phone) {
  const entry = autoDayEntry(phone)
  autoDaily[phoneDigits(phone)] = { date: autoToday(), count: (entry.count || 0) + 1, lastAt: Date.now() }
}

function autoSystemPrompt() {
  const name = autoConfig.assistantName || 'Assistente'
  const base = String(autoConfig.prompt || '').trim()
    || `Você é ${name}, assistente virtual de um negócio local no Brasil.`
  return [
    base,
    '',
    'Regras obrigatórias:',
    '- Responda em português do Brasil, de forma humana, cordial e curta (no máximo 3 frases).',
    '- Use apenas as informações fornecidas; nunca invente preços, prazos, convênios ou disponibilidade.',
    '- Se faltar informação, diga que vai confirmar com a equipe e peça o nome do cliente.',
    '- Se o cliente pedir para falar com uma pessoa, estiver irritado ou for um assunto sensível, avise que um atendente humano vai assumir.',
    '- Não peça dados sensíveis (senha, cartão, documentos).',
    '- Se perguntarem se você é humana, diga que é a assistente virtual do negócio.',
    '- Não use markdown; escreva como no WhatsApp.',
  ].join('\n')
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey, x-api-key')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  // Site publicado (HTTPS público) chamando o bridge em loopback:
  // sem este header o Chrome bloqueia a preflight (Private Network Access).
  res.setHeader('Access-Control-Allow-Private-Network', 'true')
}

function json(res, status, body) {
  cors(res)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

function redirect(res, location) {
  cors(res)
  res.writeHead(302, { Location: location })
  res.end()
}

function authorized(req, url) {
  if (!TOKEN) return true
  const header = String(req.headers.authorization || '')
  const apiKey = String(req.headers['x-api-key'] || '')
  const queryToken = url?.searchParams?.get('token') || ''
  return header === `Bearer ${TOKEN}` || apiKey === TOKEN || queryToken === TOKEN
}

function textOf(message) {
  if (!message || typeof message !== 'object') return ''
  if (typeof message.conversation === 'string') return message.conversation
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text
  if (message.imageMessage?.caption) return message.imageMessage.caption
  if (message.videoMessage?.caption) return message.videoMessage.caption
  if (message.buttonsResponseMessage?.selectedDisplayText) return message.buttonsResponseMessage.selectedDisplayText
  if (message.listResponseMessage?.title) return message.listResponseMessage.title
  if (message.audioMessage) return '[áudio]'
  if (message.documentMessage?.fileName) return `[documento: ${message.documentMessage.fileName}]`
  if (message.stickerMessage) return '[sticker]'
  return ''
}

function secondsToMs(value) {
  const n = Number(value || 0)
  if (!n) return Date.now()
  return n < 1e12 ? n * 1000 : n
}

function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`
  return digits
}

// Número real quando o WhatsApp esconde o remetente atrás de um LID
// ("123@lid"): Baileys/Evolution expõem o PN em senderPn/remoteJidAlt.
function pickRealPhone(...records) {
  const keys = ['senderPn', 'remoteJidAlt', 'participantPn', 'participantAlt']
  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue
    for (const k of keys) {
      const v = String(rec[k] || '').trim()
      if (v.endsWith('@s.whatsapp.net')) return v
      if (!v.includes('@') && v.replace(/\D/g, '').length >= 10) return v
    }
  }
  return ''
}

function lidJidOf(...records) {
  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue
    for (const k of ['remoteJid', 'lid', 'from']) {
      const v = String(rec[k] || '').trim()
      if (v.includes('@lid')) return v
    }
  }
  return ''
}

function push(raw) {
  const text = String(raw.text || '').trim()
  if (!text || raw.fromMe) return
  const id = String(raw.id || `${raw.timestamp}-${Math.random()}`)
  if (messages.some((m) => m.id === id)) return
  messages.push({
    id,
    name: raw.name || 'Contato WhatsApp',
    // Preserva JID completo (ex.: "247326195101710@lid") para contatos LID;
    // sem JID, mantém apenas os dígitos do telefone.
    phone: String(raw.phone || '').includes('@')
      ? String(raw.phone || '').trim()
      : String(raw.phone || '').replace(/\D/g, ''),
    lid: String(raw.lid || ''),
    text,
    timestamp: Number(raw.timestamp || Date.now()),
    fromMe: false,
  })
  messages = messages.slice(-MAX_MESSAGES)
  persist()
  console.log(`[bridge] mensagem de ${raw.name || raw.phone}: ${text.slice(0, 70)}`)
}

function parseEvolution(body) {
  const rows = []
  const data = body?.data || body
  const items = Array.isArray(data?.messages) ? data.messages : [data]
  for (const item of items) {
    const key = item?.key || {}
    const remote = String(key.remoteJid || item?.remoteJid || item?.from || '')
    push({
      id: key.id || item?.id || item?.key?.id,
      name: item?.pushName || body?.pushName || (pickRealPhone(item, key) || remote).split('@')[0],
      phone: pickRealPhone(item, key) || remote,
      lid: lidJidOf(item, key),
      text: textOf(item?.message || item),
      timestamp: secondsToMs(item?.messageTimestamp || body?.messageTimestamp),
      fromMe: Boolean(key.fromMe || item?.fromMe),
    })
    rows.push(key.id || item?.id)
  }
  return rows
}

function parseMeta(body) {
  const contacts = {}
  const rows = []
  for (const entry of body?.entry || []) {
    for (const change of entry?.changes || []) {
      const value = change?.value || {}
      for (const [jid, contact] of Object.entries(value.contacts || {})) {
        contacts[jid] = contact?.profile?.name || jid
      }
      for (const message of value.messages || []) {
        push({
          id: message.id,
          phone: message.from,
          name: contacts[message.from] || message.from,
          text: message.text?.body || message.button?.text || message.interactive?.button_reply?.title || '',
          timestamp: Number(message.timestamp || Date.now()) * 1000,
          fromMe: false,
        })
        rows.push(message.id)
      }
    }
  }
  return rows
}

function evoReady() {
  return Boolean(EVO.url && EVO.key && EVO.instance)
}

function evoHeaders() {
  return {
    'Content-Type': 'application/json',
    apikey: EVO.key,
    Authorization: `Bearer ${EVO.key}`,
  }
}

async function evoFetch(pathname, { method = 'GET', body } = {}) {
  const response = await fetch(`${EVO.url}${pathname}`, {
    method,
    headers: evoHeaders(),
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let parsed = {}
  try { parsed = text ? JSON.parse(text) : {} } catch { parsed = { raw: text } }
  if (!response.ok) {
    const message = parsed?.message || parsed?.error || `HTTP ${response.status}`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }
  return parsed
}

function extractRecords(payload) {
  const candidates = [
    payload?.messages?.records,
    payload?.messages,
    payload?.records,
    payload?.data?.messages?.records,
    payload?.data?.messages,
    payload?.data,
    payload,
  ]
  return candidates.find((c) => Array.isArray(c)) || null
}

async function evolutionMessages() {
  if (!evoReady()) return []
  const instance = encodeURIComponent(EVO.instance)
  const attempts = [
    { pathname: `/chat/findMessages/${instance}`, method: 'POST', body: { where: {}, page: 1, offset: 120 } },
    { pathname: `/chat/findMessages/${instance}`, method: 'POST', body: { limit: 120 } },
    { pathname: `/chat/findMessages/${instance}?limit=120`, method: 'GET' },
    { pathname: `/message/findMessages/${instance}?limit=120`, method: 'GET' },
  ]
  for (const attempt of attempts) {
    try {
      const payload = await evoFetch(attempt.pathname, attempt)
      const rows = extractRecords(payload)
      if (!rows) continue
      const parsed = []
      for (const record of rows) {
        const key = record?.key || {}
        const remote = String(key.remoteJid || record?.remoteJid || '')
        const pn = pickRealPhone(record, key)
        if ((!remote && !pn) || remote.endsWith('@g.us') || remote === 'status@broadcast') continue
        const text = textOf(record?.message || record)
        if (!text) continue
        parsed.push({
          id: key.id || record?.id || `${record?.messageTimestamp}-${remote}`,
          name: record?.pushName || (pn || remote).split('@')[0],
          phone: pn || remote,
          lid: lidJidOf(record, key),
          text,
          timestamp: secondsToMs(record?.messageTimestamp || record?.timestamp),
          fromMe: Boolean(key.fromMe || record?.fromMe),
        })
      }
      return parsed
    } catch (error) {
      console.warn(`[bridge] findMessages falhou (${attempt.method} ${attempt.pathname}): ${error.message}`)
    }
  }
  return []
}

async function mergedMessages(since) {
  const polled = await evolutionMessages()
  const map = new Map()
  for (const m of [...messages, ...polled]) {
    if (!m || m.fromMe) continue
    map.set(String(m.id), m)
  }
  return [...map.values()]
    .filter((m) => Number(m.timestamp || 0) > since)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-200)
}

async function sendViaEvolution(phone, text) {
  // JID LID ("247326195101710@lid") não é um número de telefone válido para
  // envio — sem o número real resolvido (senderPn/remoteJidAlt), falha
  // visivelmente em vez de enviar para os dígitos do LID. JID telefônico
  // comum (@s.whatsapp.net) é preservado; números comuns são normalizados.
  const raw = String(phone || '').trim()
  let number
  if (raw.includes('@lid')) {
    throw new Error('Destino LID sem número real (senderPn/remoteJidAlt indisponível para este contato)')
  } else if (raw.includes('@')) {
    number = raw
  } else {
    number = normalizePhone(phone)
  }
  if (!number) throw new Error('Telefone inválido')
  const payload = await evoFetch(`/message/sendText/${encodeURIComponent(EVO.instance)}`, {
    method: 'POST',
    body: { number, text, options: { delay: 600, presence: 'composing' } },
  })
  return { ok: true, provider: 'evolution', id: payload?.key?.id }
}

async function sendViaMeta(phone, text) {
  const phoneId = process.env.WHATSAPP_PHONE_ID || process.env.VITE_WHATSAPP_PHONE_ID || ''
  const token = process.env.WHATSAPP_TOKEN || process.env.VITE_WHATSAPP_TOKEN || ''
  if (!phoneId || !token) throw new Error('Meta não configurada no servidor')
  const response = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizePhone(phone),
      type: 'text',
      text: { body: text, preview_url: false },
    }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload?.error?.message || `Meta HTTP ${response.status}`)
  return { ok: true, provider: 'meta', id: payload?.messages?.[0]?.id }
}

function aiReady() {
  return Boolean(AI.key)
}

function aiModel() {
  return AI.model || AI_DEFAULT_MODELS[AI.provider] || AI_DEFAULT_MODELS.openai
}

function aiBase() {
  return AI.baseUrl || AI_BASES[AI.provider] || AI_BASES.openai
}

const RETRYABLE_AI_STATUS = new Set([429, 500, 502, 503, 504])

function aiCandidates() {
  const extra = String(process.env.AI_FALLBACK_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean)
  return [...new Set([aiModel(), ...extra])]
}

async function aiAttempt(model, { chatMessages, maxTokens, jsonMode }) {
  const response = await fetch(`${aiBase()}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AI.key}`,
      ...(AI.provider === 'openrouter' ? { 'HTTP-Referer': 'http://localhost' } : {}),
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      max_tokens: maxTokens,
      temperature: 0.7,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  })
  const text = await response.text()
  let payload = {}
  try { payload = text ? JSON.parse(text) : {} } catch { }
  if (!response.ok) {
    const error = new Error(payload?.error?.message || `AI HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return (payload.choices?.[0]?.message?.content || '').trim()
}

async function aiChat({ messages: chatMessages, maxTokens = 260, jsonMode = false } = {}) {
  if (!aiReady()) throw new Error('IA não configurada no servidor (defina AI_API_KEY no .env.server)')
  const candidates = aiCandidates()
  let lastError = null
  for (let round = 0; round < 2; round += 1) {
    for (const model of candidates) {
      try {
        const text = await aiAttempt(model, { chatMessages, maxTokens, jsonMode })
        if (text) return { text, model }
      } catch (error) {
        lastError = error
        if (!RETRYABLE_AI_STATUS.has(error.status)) throw error
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 700))
  }
  throw lastError || new Error('IA indisponível')
}

async function autoReplyFor(message) {
  const phone = phoneDigits(message.phone)
  if (!phone) return { skipped: 'sem-telefone' }
  if (!autoPhoneAllowed(phone)) return { skipped: 'fora-da-allowlist' }
  const pausedUntil = Number(autoPaused[phone] || 0)
  if (pausedUntil > Date.now()) return { skipped: 'pausado' }
  if (pausedUntil) delete autoPaused[phone]

  const day = autoDayEntry(phone)
  if ((day.count || 0) >= autoConfig.maxPerDay) return { skipped: 'limite-diario' }
  if (day.lastAt && Date.now() - day.lastAt < autoConfig.cooldownSeconds * 1000) {
    return { skipped: 'cooldown' }
  }

  const rows = await evolutionMessages()
  const history = rows
    .filter((row) => row.text && samePhone(row.phone, phone))
    .sort((a, b) => Number(a.timestamp) - Number(b.timestamp))
    .slice(-14)
    .map((row) => ({ role: row.fromMe ? 'assistant' : 'user', content: row.text }))
  if (!history.length || history[history.length - 1].role !== 'user') {
    history.push({ role: 'user', content: message.text })
  } else if (history[history.length - 1].content !== message.text) {
    history.push({ role: 'user', content: message.text })
  }

  const result = await aiChat({
    messages: [{ role: 'system', content: autoSystemPrompt() }, ...history],
    maxTokens: 220,
  })
  const reply = String(result.text || '').trim()
  if (!reply) throw new Error('IA retornou resposta vazia')

  if (autoConfig.dryRun) {
    autoBumpDaily(phone)
    console.log(`[auto-reply] DRY RUN para ${phone}: ${reply.slice(0, 120)}`)
    return { ok: true, dryRun: true, reply }
  }
  if (autoConfig.delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, autoConfig.delayMs))
  }
  await sendViaEvolution(phone, reply)
  autoBumpDaily(phone)
  console.log(`[auto-reply] respondido ${phone} (${result.model}): ${reply.slice(0, 90)}`)
  return { ok: true, reply, model: result.model }
}

async function autoReplyTick() {
  if (autoBusy || !evoReady()) return
  if (!autoConfig.enabled && autoBaseline) return
  autoBusy = true
  try {
    const rows = await evolutionMessages()
    if (!autoBaseline) {
      rows.forEach((row) => autoSeen.add(String(row.id)))
      autoBaseline = true
      persistAuto()
      console.log(`[auto-reply] baseline: ${rows.length} mensagem(ns) antigas ignoradas`)
      return
    }

    const now = Date.now()
    const fresh = []
    for (const row of rows) {
      const id = String(row.id)
      if (autoSeen.has(id)) continue
      if (row.fromMe || !row.text) {
        autoSeen.add(id)
        continue
      }
      if (now - Number(row.timestamp || 0) > autoConfig.ignoreOlderThanSeconds * 1000) {
        autoSeen.add(id)
        continue
      }
      fresh.push(row)
    }
    if (!fresh.length) return

    if (now - lastAppActivity < APP_PRESENCE_MS) {
      fresh.forEach((row) => autoSeen.add(String(row.id)))
      autoStats.skipped += fresh.length
      persistAuto()
      return
    }
    if (!aiReady()) return

    for (const message of fresh) {
      autoSeen.add(String(message.id))
      try {
        const result = await autoReplyFor(message)
        if (result?.ok) {
          autoStats.replies += 1
          autoStats.lastReplyAt = Date.now()
        }
      } catch (error) {
        autoStats.errors += 1
        autoStats.lastError = error.message
        console.warn(`[auto-reply] falha com ${message.phone}: ${error.message}`)
      }
    }
    persistAuto()
  } catch (error) {
    console.warn(`[auto-reply] ciclo falhou: ${error.message}`)
  } finally {
    autoBusy = false
  }
}

function autoStatus() {
  const now = Date.now()
  const paused = Object.entries(autoPaused).filter(([, until]) => Number(until) > now).length
  return {
    ok: true,
    enabled: Boolean(autoConfig.enabled),
    dryRun: Boolean(autoConfig.dryRun),
    allContacts: Boolean(autoConfig.allContacts),
    allowlist: autoConfig.allowlist,
    assistantName: autoConfig.assistantName,
    baseline: autoBaseline,
    appOnline: now - lastAppActivity < APP_PRESENCE_MS,
    paused,
    evolution: evoReady(),
    ai: aiReady(),
    stats: { ...autoStats },
    config: {
      delayMs: autoConfig.delayMs,
      cooldownSeconds: autoConfig.cooldownSeconds,
      maxPerDay: autoConfig.maxPerDay,
      ignoreOlderThanSeconds: autoConfig.ignoreOlderThanSeconds,
    },
  }
}

function applyAutoConfig(patch = {}) {
  const wasEnabled = Boolean(autoConfig.enabled)
  if (patch.enabled !== undefined) autoConfig.enabled = Boolean(patch.enabled)
  if (patch.dryRun !== undefined) autoConfig.dryRun = Boolean(patch.dryRun)
  if (patch.allContacts !== undefined) autoConfig.allContacts = Boolean(patch.allContacts)
  if (patch.allowlist !== undefined) {
    autoConfig.allowlist = Array.isArray(patch.allowlist)
      ? patch.allowlist.map((phone) => phoneDigits(phone)).filter(Boolean)
      : parsePhoneList(patch.allowlist)
  }
  if (patch.prompt !== undefined) autoConfig.prompt = String(patch.prompt || '')
  if (patch.assistantName !== undefined) autoConfig.assistantName = String(patch.assistantName || 'Assistente')
  for (const key of ['delayMs', 'cooldownSeconds', 'maxPerDay', 'ignoreOlderThanSeconds', 'pollMs']) {
    if (patch[key] !== undefined && Number.isFinite(Number(patch[key]))) autoConfig[key] = Number(patch[key])
  }
  if (!wasEnabled && autoConfig.enabled) {
    autoBaseline = false
    autoStats.lastError = ''
  }
  persistAuto()
  return autoStatus()
}

function startAutoReplyLoop() {
  if (autoTimer) return
  const interval = Math.max(2000, Number(autoConfig.pollMs) || 5000)
  autoTimer = setInterval(autoReplyTick, interval)
  autoTimer.unref?.()
  autoReplyTick()
}

async function evolutionStatus() {
  if (!evoReady()) {
    return { configured: false, state: 'not-configured', label: 'Configure EVOLUTION_* no servidor' }
  }
  try {
    const payload = await evoFetch(`/instance/connectionState/${encodeURIComponent(EVO.instance)}`)
    const state = String(payload?.instance?.state || payload?.state || 'unknown').toLowerCase()
    const labels = {
      open: 'WhatsApp conectado',
      connecting: 'Conectando…',
      close: 'Desconectado — leia o QR Code',
      qrcode: 'Aguardando leitura do QR Code',
      unknown: 'Estado desconhecido',
    }
    return { configured: true, state, label: labels[state] || state }
  } catch (error) {
    return { configured: true, state: 'error', label: error.message }
  }
}

async function evolutionQR() {
  if (!evoReady()) throw new Error('Evolution não configurada no servidor')
  const instance = encodeURIComponent(EVO.instance)
  const attempts = [
    { pathname: `/instance/connect/${instance}`, method: 'GET' },
    { pathname: `/instance/qrcode/${instance}`, method: 'GET' },
  ]
  let lastError = null
  for (const attempt of attempts) {
    try {
      const payload = await evoFetch(attempt.pathname, attempt)
      const raw = payload?.base64 || payload?.qrcode?.base64 || payload?.qrcode?.code
        || payload?.qrcode || payload?.code || payload?.image || ''
      if (!raw) throw new Error('QR Code indisponível — a instância pode já estar conectada')
      const value = String(raw)
      return value.startsWith('data:') ? value : `data:image/png;base64,${value}`
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('Falha ao buscar QR Code')
}

async function readBody(req, res) {
  let body = ''
  let tooLarge = false
  for await (const chunk of req) {
    if (tooLarge) continue
    body += chunk
    if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
      tooLarge = true
      body = ''
    }
  }
  if (tooLarge) {
    json(res, 413, { ok: false, error: 'corpo muito grande' })
    return null
  }
  return body
}

export async function createBridgeHandler(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'OPTIONS') return json(res, 204, {})

  if (await handleGoogleRequest(req, res, url, { json, readBody, authorized, redirect })) return

  if (await handleCampaignsRequest(req, res, url, { json, readBody })) return

  if (url.pathname === '/health') {
    return json(res, 200, {
      ok: true,
      service: 'mini-ghl-bridge',
      buffered: messages.length,
      auth: Boolean(TOKEN),
      evolution: { configured: evoReady(), instance: EVO.instance || null },
      ai: { configured: aiReady(), provider: AI.provider, model: aiModel(), fallbacks: aiCandidates().slice(1) },
      google: { configured: googleConfigured() },
      campaigns: { configured: true, storage: supabaseReady() ? 'supabase' : 'local' },
      autoReply: autoStatus(),
    })
  }

  if (url.pathname === '/status') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    lastAppActivity = Date.now()
    const evolution = await evolutionStatus()
    return json(res, 200, {
      ok: true,
      bridge: true,
      evolution,
      ai: { configured: aiReady(), provider: AI.provider, model: aiModel() },
    })
  }

  if (url.pathname === '/qr') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    try {
      return json(res, 200, { ok: true, qrcode: await evolutionQR() })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/messages' && req.method === 'GET') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    lastAppActivity = Date.now()
    const since = Number(url.searchParams.get('since') || 0) || 0
    try {
      return json(res, 200, { ok: true, messages: await mergedMessages(since) })
    } catch (error) {
      return json(res, 200, { ok: false, error: error.message, messages: messages.filter((m) => m.timestamp > since) })
    }
  }

  if (url.pathname === '/send' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })

    // Rate limiting: max 10 mensagens por minuto por IP
    const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
    const rateLimit = rateLimitCheck(clientIp)
    if (!rateLimit.allowed) {
      return json(res, 429, {
        ok: false,
        error: 'Limite de mensagens excedido. Tente novamente em breve.',
        retryAfter: rateLimit.retryAfter,
      })
    }

    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      const text = String(body.text || '').trim()
      if (!body.phone || !text) return json(res, 400, { ok: false, error: 'phone e text são obrigatórios' })
      const result = evoReady() ? await sendViaEvolution(body.phone, text) : await sendViaMeta(body.phone, text)
      return json(res, 200, result)
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/send-media' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })

    const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
    const rateLimit = rateLimitCheck(clientIp)
    if (!rateLimit.allowed) {
      return json(res, 429, { ok: false, error: 'Limite de mensagens excedido.', retryAfter: rateLimit.retryAfter })
    }
    if (!evoReady()) return json(res, 400, { ok: false, error: 'Evolution não configurada' })

    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      const number = normalizePhone(body.phone)
      if (!number || !body.media) return json(res, 400, { ok: false, error: 'phone e media são obrigatórios' })

      const response = await fetch(`${EVO.url}/message/sendMedia/${encodeURIComponent(EVO.instance)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: EVO.key },
        body: JSON.stringify({
          number,
          media: body.media,
          mediatype: body.mediatype || 'document',
          mimetype: body.mimetype || 'application/octet-stream',
          fileName: body.fileName || 'arquivo',
          caption: body.caption || '',
        }),
      })
      const text = await response.text()
      let payload = {}
      try { payload = text ? JSON.parse(text) : {} } catch {}
      if (!response.ok) {
        return json(res, 502, { ok: false, error: payload?.message || `Evolution HTTP ${response.status}` })
      }
      return json(res, 200, { ok: true, id: payload?.key?.id, provider: 'evolution' })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/ai/chat' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })

    // Rate limiting: max 10 chamadas por minuto por IP
    const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
    const rateLimit = rateLimitCheck(clientIp)
    if (!rateLimit.allowed) {
      return json(res, 429, {
        ok: false,
        error: 'Limite de chamadas excedido. Tente novamente em breve.',
        retryAfter: rateLimit.retryAfter,
      })
    }

    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      if (!Array.isArray(body.messages) || !body.messages.length) {
        return json(res, 400, { ok: false, error: 'messages é obrigatório' })
      }
      const result = await aiChat({
        messages: body.messages,
        maxTokens: Number(body.maxTokens) || 260,
        jsonMode: Boolean(body.json),
      })
      return json(res, 200, { ok: true, text: result.text, provider: AI.provider, model: result.model })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/auto-reply/status' && req.method === 'GET') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    return json(res, 200, autoStatus())
  }

  if (url.pathname === '/auto-reply/config' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      return json(res, 200, { ok: true, ...applyAutoConfig(body) })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/auto-reply/pause' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      const phone = phoneDigits(body.phone)
      if (!phone) return json(res, 400, { ok: false, error: 'phone é obrigatório' })
      const minutes = Number(body.minutes || 0)
      if (!minutes || minutes <= 0) {
        delete autoPaused[phone]
        persistAuto()
        return json(res, 200, { ok: true, phone, paused: false })
      }
      autoPaused[phone] = Date.now() + minutes * 60000
      persistAuto()
      return json(res, 200, { ok: true, phone, paused: true, until: autoPaused[phone] })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (url.pathname === '/auto-reply/test' && req.method === 'POST') {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    try {
      if (!aiReady()) throw new Error('IA não configurada no servidor')
      const raw = await readBody(req, res)
      if (raw === null) return
      const body = JSON.parse(raw || '{}')
      const text = String(body.text || '').trim()
      if (!text) return json(res, 400, { ok: false, error: 'text é obrigatório' })
      const phone = phoneDigits(body.phone)
      let history = []
      if (phone) {
        const rows = await evolutionMessages()
        history = rows
          .filter((row) => row.text && samePhone(row.phone, phone))
          .sort((a, b) => Number(a.timestamp) - Number(b.timestamp))
          .slice(-14)
          .map((row) => ({ role: row.fromMe ? 'assistant' : 'user', content: row.text }))
      }
      history.push({ role: 'user', content: text })
      const result = await aiChat({
        messages: [{ role: 'system', content: autoSystemPrompt() }, ...history],
        maxTokens: 220,
      })
      return json(res, 200, { ok: true, text: result.text, model: result.model })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  if (req.method === 'POST' && ['/webhook/evolution', '/webhook/meta'].includes(url.pathname)) {
    if (!authorized(req, url)) return json(res, 401, { error: 'token inválido' })
    try {
      const raw = await readBody(req, res)
      if (raw === null) return
      const parsed = JSON.parse(raw || '{}')
      const inserted = url.pathname === '/webhook/meta' ? parseMeta(parsed) : parseEvolution(parsed)
      return json(res, 200, { ok: true, received: inserted.length })
    } catch (error) {
      return json(res, 400, { ok: false, error: error.message })
    }
  }

  return json(res, 404, { error: 'not found' })
}

const server = http.createServer(createBridgeHandler)

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(PORT, HOST, () => {
    console.log(`[bridge] ouvindo em http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`)
    console.log(`[bridge] Evolution: ${evoReady() ? `${EVO.url} · instância ${EVO.instance}` : 'não configurada (defina EVOLUTION_URL/API_KEY/INSTANCE)'}`)
    console.log(`[bridge] IA: ${aiReady() ? `${AI.provider}/${aiModel()}` : 'não configurada (defina AI_API_KEY)'}`)
    console.log(`[bridge] auth: ${TOKEN ? 'token obrigatório' : 'aberta (defina BRIDGE_TOKEN para produção)'}`)
    console.log(`[bridge] auto-resposta: ${autoConfig.enabled ? (autoConfig.dryRun ? 'ativa (dry-run)' : 'ativa') : 'desativada'} · ${autoConfig.allContacts ? 'todos os contatos' : `allowlist (${autoConfig.allowlist.length})`}`)
    console.log(`[bridge] campanhas: ativas (${supabaseReady() ? 'Supabase' : 'arquivo local — defina SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY para persistir no banco'})`)
    startAutoReplyLoop()
    startCampaignWorker()
  })
}
