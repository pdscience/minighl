import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.join(__dirname, '.campaigns-data.json')

const SUPABASE_URL = process.env.SUPABASE_URL || ''
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
let supabase = null

try {
  if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
} catch {
  supabase = null
}

function supabaseReady() {
  return Boolean(supabase)
}

/* ------------------------------------------------------------------ */
/*  Armazenamento local (fallback quando Supabase não configurado)    */
/* ------------------------------------------------------------------ */
function readLocalData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
  } catch {
    return { campaigns: [], campaign_contacts: [], campaign_opt_out: [], campaign_logs: [] }
  }
}

function writeLocalData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2))
  } catch (error) {
    console.error('[campaigns] falha ao gravar arquivo local:', error.message)
  }
}

/* ------------------------------------------------------------------ */
/*  Helpers de acesso (Supabase preferido; arquivo local como fallback) */
/* ------------------------------------------------------------------ */
async function select(tableName, { filter, order, limit, single } = {}) {
  if (supabaseReady()) {
    let q = supabase.from(tableName).select('*')
    if (filter) {
      for (const [key, value] of Object.entries(filter)) {
        q = q.eq(key, value)
      }
    }
    if (order) q = q.order(order.column, { ascending: order.ascending !== false })
    if (limit) q = q.limit(limit)
    if (single) q = q.maybeSingle()
    const { data, error } = await q
    if (error) throw error
    return single ? data : (data || [])
  }
  const data = readLocalData()
  let rows = data[tableName] || []
  if (filter) {
    rows = rows.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v))
  }
  if (order) {
    rows.sort((a, b) => {
      const av = a[order.column]
      const bv = b[order.column]
      if (av < bv) return order.ascending !== false ? -1 : 1
      if (av > bv) return order.ascending !== false ? 1 : -1
      return 0
    })
  }
  if (limit) rows = rows.slice(0, limit)
  return single ? (rows[0] || null) : rows
}

async function insert(tableName, row) {
  if (supabaseReady()) {
    const { data, error } = await supabase.from(tableName).insert(row).select().single()
    if (error) throw error
    return data
  }
  const data = readLocalData()
  const newRow = { ...row, id: row.id || crypto.randomUUID(), created_at: new Date().toISOString() }
  data[tableName] = [...(data[tableName] || []), newRow]
  writeLocalData(data)
  return newRow
}

async function update(tableName, id, patch) {
  if (supabaseReady()) {
    const { data, error } = await supabase
      .from(tableName)
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data
  }
  const data = readLocalData()
  const rows = data[tableName] || []
  const idx = rows.findIndex((r) => r.id === id)
  if (idx === -1) throw new Error(`${tableName} não encontrado: ${id}`)
  rows[idx] = { ...rows[idx], ...patch, updated_at: new Date().toISOString() }
  data[tableName] = rows
  writeLocalData(data)
  return rows[idx]
}

async function remove(tableName, id) {
  if (supabaseReady()) {
    const { error } = await supabase.from(tableName).delete().eq('id', id)
    if (error) throw error
    return
  }
  const data = readLocalData()
  data[tableName] = (data[tableName] || []).filter((r) => r.id !== id)
  writeLocalData(data)
}

/* ------------------------------------------------------------------ */
/*  Worker de envio de campanha                                       */
/* ------------------------------------------------------------------ */
let campaignTimer = null
let campaignProcessing = false

function nowIso() {
  return new Date().toISOString()
}

function inQuietHours(campaign) {
  const start = campaign.quiet_hours_start || '22:00'
  const end = campaign.quiet_hours_end || '08:00'
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const startMinutes = sh * 60 + sm
  const endMinutes = eh * 60 + em
  if (startMinutes < endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes < endMinutes
  }
  // noites: ex. 22:00 -> 08:00
  return nowMinutes >= startMinutes || nowMinutes < endMinutes
}

function lastSendAgo(campaign) {
  if (!campaign.last_send_at) return Infinity
  return Date.now() - new Date(campaign.last_send_at).getTime()
}

async function countSentToday(organizationId) {
  const today = new Date().toISOString().slice(0, 10)
  const rows = await select('campaign_logs', {
    filter: { organization_id: organizationId, status: 'sent', sent_at: today }, // best-effort; Supabase won't match partial timestamp this way
  })
  // fallback: filter in memory for the day prefix
  const all = await select('campaign_logs', { filter: { organization_id: organizationId, status: 'sent' } })
  return all.filter((l) => String(l.sent_at || '').startsWith(today)).length
}

async function countSentCampaign(campaignId) {
  const rows = await select('campaign_logs', { filter: { campaign_id: campaignId, status: 'sent' } })
  return rows.length
}

async function getPendingContact(campaign) {
  const rows = await select('campaign_contacts', {
    filter: { campaign_id: campaign.id, status: 'pending' },
    order: { column: 'created_at', ascending: true },
    limit: 1,
  })
  return rows[0] || null
}

async function isOptedOut(organizationId, phone) {
  const rows = await select('campaign_opt_out', { filter: { organization_id: organizationId, phone } })
  return rows.length > 0
}

async function processCampaign(campaign) {
  // total cap
  const sentTotal = await countSentCampaign(campaign.id)
  if (sentTotal >= (campaign.total_cap || 50)) {
    await update('campaigns', campaign.id, { status: 'completed' })
    return
  }

  // daily cap
  const sentToday = await countSentToday(campaign.organization_id)
  if (sentToday >= (campaign.daily_cap || 50)) {
    return // try again tomorrow
  }

  // quiet hours
  if (inQuietHours(campaign)) {
    return
  }

  // interval since last send
  const interval = Number(campaign.interval_seconds || 60)
  if (lastSendAgo(campaign) < interval * 1000) {
    return
  }

  const contact = await getPendingContact(campaign)
  if (!contact) {
    await update('campaigns', campaign.id, { status: 'completed' })
    return
  }

  // opt-out check
  if (await isOptedOut(campaign.organization_id, contact.phone)) {
    await update('campaign_contacts', contact.id, { status: 'skipped', error: 'opt_out' })
    await insert('campaign_logs', {
      campaign_id: campaign.id,
      contact_id: contact.contact_id,
      phone: contact.phone,
      status: 'skipped_opt_out',
    })
    return
  }

  // build message with {nome}
  let message = String(campaign.message_template || '').replace(/\{nome\}/gi, contact.name || 'cliente')
  if (!message.trim()) {
    await update('campaign_contacts', contact.id, { status: 'failed', error: 'mensagem vazia' })
    await insert('campaign_logs', {
      campaign_id: campaign.id,
      contact_id: contact.contact_id,
      phone: contact.phone,
      status: 'failed',
      error: 'mensagem vazia',
    })
    return
  }

  // send via Evolution or Meta (reuse bridge logic)
  let result
  try {
    const EVO = {
      url: String(process.env.EVOLUTION_URL || process.env.VITE_WHATSAPP_API_URL || '').replace(/\/$/, ''),
      key: process.env.EVOLUTION_API_KEY || process.env.VITE_WHATSAPP_API_KEY || '',
      instance: process.env.EVOLUTION_INSTANCE || process.env.VITE_WHATSAPP_INSTANCE || '',
    }
    const number = String(contact.phone || '').replace(/\D/g, '')
    if (!number) throw new Error('telefone inválido')

    const payload = {
      number,
      text: message,
      options: { delay: 600, presence: 'composing' },
    }

    const response = await fetch(`${EVO.url}/message/sendText/${encodeURIComponent(EVO.instance)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: EVO.key,
        Authorization: `Bearer ${EVO.key}`,
      },
      body: JSON.stringify(payload),
    })
    const text = await response.text()
    let json = {}
    try { json = text ? JSON.parse(text) : {} } catch {}

    if (!response.ok) {
      throw new Error(json?.message || json?.error || `HTTP ${response.status}`)
    }

    result = { ok: true, id: json?.key?.id }
  } catch (error) {
    result = { ok: false, error: error.message || 'envio falhou' }
  }

  if (result.ok) {
    await update('campaign_contacts', contact.id, {
      status: 'sent',
      attempts: (contact.attempts || 0) + 1,
      last_attempt_at: nowIso(),
      delivered_at: nowIso(),
    })
    await update('campaigns', campaign.id, { last_send_at: nowIso() })
    await insert('campaign_logs', {
      campaign_id: campaign.id,
      contact_id: contact.contact_id,
      phone: contact.phone,
      status: 'sent',
    })
  } else {
    await update('campaign_contacts', contact.id, {
      status: 'failed',
      attempts: (contact.attempts || 0) + 1,
      last_attempt_at: nowIso(),
      error: result.error,
    })
    await insert('campaign_logs', {
      campaign_id: campaign.id,
      contact_id: contact.contact_id,
      phone: contact.phone,
      status: 'failed',
      error: result.error,
    })
  }
}

async function processCampaigns() {
  if (campaignProcessing) return
  campaignProcessing = true
  try {
    if (!supabaseReady()) return
    const campaigns = await select('campaigns', {
      filter: { status: 'active' },
      order: { column: 'created_at', ascending: true },
    })
    for (const campaign of campaigns) {
      await processCampaign(campaign)
    }
  } catch (error) {
    console.error('[campaigns] worker erro:', error.message)
  } finally {
    campaignProcessing = false
  }
}

function startCampaignWorker() {
  if (campaignTimer) return
  campaignTimer = setInterval(processCampaigns, 30000)
  processCampaigns()
}

function stopCampaignWorker() {
  if (campaignTimer) {
    clearInterval(campaignTimer)
    campaignTimer = null
  }
}

/* ------------------------------------------------------------------ */
/*  Rotas HTTP                                                        */
/* ------------------------------------------------------------------ */
function orgFrom(url) {
  return String(url.searchParams.get('org') || '').trim()
}

function requiresSupabase(res) {
  if (!supabaseReady()) {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({
      ok: false,
      error: 'Supabase não configurado no bridge. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.server.',
    }))
    return false
  }
  return true
}

export async function handleCampaignsRequest(req, res, url, helpers = {}) {
  if (!url.pathname.startsWith('/campaigns')) return false

  const json = helpers.json
  const readBody = helpers.readBody

  async function readJsonBody() {
    const raw = await readBody(req, res)
    if (raw === null) return null
    try {
      return JSON.parse(raw || '{}')
    } catch {
      return {}
    }
  }

  // List campaigns
  if (url.pathname === '/campaigns' && req.method === 'GET') {
    if (!requiresSupabase(res)) return true
    const org = orgFrom(url)
    if (!org) {
      json(res, 400, { ok: false, error: 'org é obrigatório' })
      return true
    }
    try {
      const rows = await select('campaigns', {
        filter: { organization_id: org },
        order: { column: 'created_at', ascending: false },
      })
      json(res, 200, { ok: true, campaigns: rows })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  // Create campaign
  if (url.pathname === '/campaigns' && req.method === 'POST') {
    if (!requiresSupabase(res)) return true
    try {
      const body = await readJsonBody()
      const org = String(body.organization_id || '').trim()
      const name = String(body.name || '').trim()
      const message_template = String(body.message_template || '').trim()
      if (!org || !name || !message_template) {
        json(res, 400, { ok: false, error: 'organization_id, name e message_template são obrigatórios' })
        return true
      }
      const campaign = await insert('campaigns', {
        organization_id: org,
        name,
        message_template,
        total_cap: Number(body.total_cap) || 50,
        daily_cap: Number(body.daily_cap) || 50,
        interval_seconds: Number(body.interval_seconds) || 60,
        quiet_hours_start: body.quiet_hours_start || '22:00',
        quiet_hours_end: body.quiet_hours_end || '08:00',
        status: body.status || 'draft',
      })
      // insert contacts
      const contacts = Array.isArray(body.contacts) ? body.contacts : []
      for (const c of contacts) {
        await insert('campaign_contacts', {
          campaign_id: campaign.id,
          contact_id: String(c.contact_id || ''),
          phone: String(c.phone || ''),
          name: String(c.name || 'contato'),
          status: 'pending',
        })
      }
      json(res, 200, { ok: true, campaign })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  // Update campaign (patch status or fields)
  if (url.pathname.match(/^\/campaigns\/[^/]+$/) && req.method === 'PATCH') {
    if (!requiresSupabase(res)) return true
    try {
      const id = url.pathname.split('/')[2]
      const body = await readJsonBody()
      const patch = {}
      if (body.status !== undefined) patch.status = body.status
      if (body.name !== undefined) patch.name = body.name
      if (body.message_template !== undefined) patch.message_template = body.message_template
      if (body.total_cap !== undefined) patch.total_cap = Number(body.total_cap)
      if (body.daily_cap !== undefined) patch.daily_cap = Number(body.daily_cap)
      if (body.interval_seconds !== undefined) patch.interval_seconds = Number(body.interval_seconds)
      if (body.quiet_hours_start !== undefined) patch.quiet_hours_start = body.quiet_hours_start
      if (body.quiet_hours_end !== undefined) patch.quiet_hours_end = body.quiet_hours_end
      const updated = await update('campaigns', id, patch)
      json(res, 200, { ok: true, campaign: updated })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  // Campaign contacts
  if (url.pathname.match(/^\/campaigns\/[^/]+\/contacts$/) && req.method === 'GET') {
    if (!requiresSupabase(res)) return true
    try {
      const id = url.pathname.split('/')[2]
      const rows = await select('campaign_contacts', {
        filter: { campaign_id: id },
        order: { column: 'created_at', ascending: true },
      })
      json(res, 200, { ok: true, contacts: rows })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  // Campaign logs
  if (url.pathname.match(/^\/campaigns\/[^/]+\/logs$/) && req.method === 'GET') {
    if (!requiresSupabase(res)) return true
    try {
      const id = url.pathname.split('/')[2]
      const rows = await select('campaign_logs', {
        filter: { campaign_id: id },
        order: { column: 'sent_at', ascending: false },
        limit: 200,
      })
      const summary = {
        total: rows.length,
        sent: rows.filter((r) => r.status === 'sent').length,
        failed: rows.filter((r) => r.status === 'failed').length,
        skipped_opt_out: rows.filter((r) => r.status === 'skipped_opt_out').length,
        skipped_quiet_hours: rows.filter((r) => r.status === 'skipped_quiet_hours').length,
        skipped_daily_cap: rows.filter((r) => r.status === 'skipped_daily_cap').length,
      }
      json(res, 200, { ok: true, logs: rows, summary })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  // Pause/resume/cancel via POST action
  if (url.pathname.match(/^\/campaigns\/[^/]+\/(pause|resume|cancel)$/) && req.method === 'POST') {
    if (!requiresSupabase(res)) return true
    try {
      const id = url.pathname.split('/')[2]
      const action = url.pathname.split('/')[3]
      const statusMap = { pause: 'paused', resume: 'active', cancel: 'cancelled' }
      const updated = await update('campaigns', id, { status: statusMap[action] })
      json(res, 200, { ok: true, campaign: updated })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  return false
}

export { startCampaignWorker, stopCampaignWorker, supabaseReady }
