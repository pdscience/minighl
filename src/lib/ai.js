import { getIntegrations, updateIntegrations } from './config.js'
import { bridgeBase, getWhatsAppConfig } from './whatsapp.js'
import { NICHE_TEMPLATES } from '../data/seed.js'

const PROVIDER_BASES = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  together: 'https://api.together.xyz/v1',
}

export const AI_PROVIDERS = [
  { key: 'openai', label: 'OpenAI', model: 'gpt-4o-mini' },
  { key: 'deepseek', label: 'DeepSeek', model: 'deepseek-chat' },
  { key: 'openrouter', label: 'OpenRouter', model: 'openai/gpt-4o-mini' },
  { key: 'groq', label: 'Groq', model: 'llama-3.3-70b-versatile' },
  { key: 'gemini', label: 'Google Gemini', model: 'gemini-3.8-flash' },
  { key: 'together', label: 'Together AI', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
]

export function getAIConfig() {
  return getIntegrations().ai
}

export function configureAI(patch) {
  return updateIntegrations({ ai: patch })
}

export function defaultModelFor(provider) {
  return AI_PROVIDERS.find((p) => p.key === provider)?.model || 'gpt-4o-mini'
}

export function baseUrlFor(config = getAIConfig()) {
  return String(config.baseUrl || PROVIDER_BASES[config.provider] || PROVIDER_BASES.openai).replace(/\/$/, '')
}

export function modelFor(config = getAIConfig()) {
  return config.model || defaultModelFor(config.provider)
}

export function isAIConfigured() {
  const c = getAIConfig()
  if (bridgeBase()) return true
  return Boolean(c.apiKey && baseUrlFor(c))
}

function pick(list, seed) {
  return list[Math.abs(seed) % list.length]
}

function templateFor(account) {
  return NICHE_TEMPLATES[account?.settings?.template] || NICHE_TEMPLATES.odontologia
}

function systemPrompt(account) {
  const t = templateFor(account)
  const s = account?.settings || {}
  return [
    `Você é ${s.assistant || t.assistant}, assistente virtual de ${account?.name}.`,
    `Tom de voz: ${s.tone || t.tone}. Responda sempre em Português do Brasil.`,
    'Seja breve, natural e humanizado. Nunca invente preços, horários ou dados que não estejam na base.',
    'Se precisar de uma ação humana (agendamento, orçamento, urgência médica), sinalize isso com clareza.',
    `Base de conhecimento: ${s.knowledge || t.knowledge}`,
  ].join('\n')
}

async function chat(messages, { maxTokens = 260, json = false } = {}) {
  const c = getAIConfig()
  const bridge = bridgeBase()
  if (bridge) {
    const bridgeToken = getWhatsAppConfig().bridgeToken
    const response = await fetch(`${bridge}/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bridgeToken ? { Authorization: `Bearer ${bridgeToken}` } : {}),
      },
      body: JSON.stringify({ messages, maxTokens, json }),
    })
    const text = await response.text()
    let payload = {}
    try { payload = text ? JSON.parse(text) : {} } catch { }
    if (!response.ok || payload?.ok === false) throw new Error(payload?.error || `AI HTTP ${response.status}`)
    return String(payload.text || '').trim()
  }
  const response = await fetch(`${baseUrlFor(c)}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${c.apiKey}`,
      ...(c.provider === 'openrouter' ? { 'HTTP-Referer': location?.origin || '' } : {}),
    },
    body: JSON.stringify({
      model: modelFor(c),
      messages,
      max_tokens: maxTokens,
      temperature: 0.7,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  })
  const text = await response.text()
  let jsonBody = {}
  try { jsonBody = text ? JSON.parse(text) : {} } catch { }
  if (!response.ok) throw new Error(jsonBody?.error?.message || `AI HTTP ${response.status}`)
  return (jsonBody.choices?.[0]?.message?.content || '').trim()
}

export async function testAI() {
  if (!isAIConfigured()) return { ok: false, error: 'Informe a chave de API' }
  try {
    const text = await chat([{ role: 'user', content: 'Responda apenas: OK' }], { maxTokens: 12 })
    return { ok: true, reply: text, provider: getAIConfig().provider, model: modelFor() }
  } catch (error) {
    return { ok: false, error: error?.message || 'Falha ao testar a IA' }
  }
}

export async function generateReply({ account, contact, userText }) {
  const t = templateFor(account)
  const fallback = () => pick(t.aiReplies, (userText || '').length + (contact?.messages?.length || 0))
  if (!isAIConfigured()) return { text: fallback(), source: 'simulado' }

  const history = (contact?.messages || [])
    .slice(-8)
    .map((m) => ({ role: m.from === 'contact' ? 'user' : m.from === 'ai' ? 'assistant' : 'system', content: m.text }))

  try {
    const text = await chat([
      { role: 'system', content: systemPrompt(account) },
      ...history,
      { role: 'user', content: userText },
    ])
    return { text: text || fallback(), source: getAIConfig().provider }
  } catch {
    return { text: fallback(), source: 'simulado' }
  }
}

export async function summarizeLead({ account, contact }) {
  const lead = contact?.lead
  const fallback = () => [
    `${account?.settings?.assistant || templateFor(account).assistant} • Resumo rápido para ${contact?.name}`,
    '',
    `Interesse: ${lead?.interest}`,
    `${lead?.fieldLabel}: ${lead?.fieldValue}`,
    `Urgência: ${lead?.urgency}`,
    `Melhor horário: ${lead?.bestTime}`,
    `Origem: ${lead?.origin}`,
    `Valor estimado: ${lead?.value}`,
  ].join('\n')

  if (!isAIConfigured()) return { text: fallback(), source: 'simulado' }

  try {
    const text = await chat([
      {
        role: 'system',
        content: 'Você extrai dados de leads em Português do Brasil. Responda em 6 linhas no formato: Interesse, Tipo/Convênio, Urgência, Melhor horário, Origem, Próximo passo.',
      },
      {
        role: 'user',
        content: `Contato: ${contact?.name}\nLead: ${JSON.stringify(lead)}\nConversa: ${JSON.stringify((contact?.messages || []).slice(-6))}`,
      },
    ], { maxTokens: 200 })
    return { text: text || fallback(), source: getAIConfig().provider }
  } catch {
    return { text: fallback(), source: 'simulado' }
  }
}

export async function extractLead({ account, contact }) {
  const t = templateFor(account)
  if (!isAIConfigured()) return null
  try {
    const raw = await chat([
      {
        role: 'system',
        content: 'Extraia dados de um lead de WhatsApp para um CRM. Responda APENAS com JSON válido: {"interest","fieldValue","urgency","bestTime","summary"}. Use strings curtas em Português do Brasil.',
      },
      {
        role: 'user',
        content: `Empresa: ${account?.name}\nBase: ${account?.settings?.knowledge || t.knowledge}\nMensagens: ${JSON.stringify((contact?.messages || []).slice(-6).map((m) => m.text))}`,
      },
    ], { maxTokens: 220, json: true })
    const data = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''))
    return {
      interest: data.interest || null,
      fieldValue: data.fieldValue || null,
      urgency: data.urgency || null,
      bestTime: data.bestTime || null,
      summary: data.summary || null,
    }
  } catch {
    return null
  }
}
