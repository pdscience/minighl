import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { buildGoogleAuthUrl, parseOAuthCallback, reviewWriteUrl } from '../src/lib/google.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const TOKENS_FILE = path.join(__dirname, '.google-tokens.json')

// Cache curto de contas/locais: as APIs do Meu Negócio têm cota baixa por
// minuto e o painel chama a listagem a cada montagem/clique.
const locationsCache = new Map()
const LOCATIONS_CACHE_TTL_MS = 5 * 60 * 1000

const GOOGLE = {
  clientId: process.env.GOOGLE_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  redirectUri: process.env.GOOGLE_OAUTH_REDIRECT_URI
    || `http://localhost:${process.env.BRIDGE_PORT || 4300}/google/oauth/callback`,
  appBaseUrl: String(process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  scopes: [
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/business.manage',
  ],
}

const SUPABASE_URL = process.env.SUPABASE_URL || ''
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
let supabaseClient = null

async function getSupabase() {
  if (supabaseClient) return supabaseClient
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    const { createClient } = await import('@supabase/supabase-js')
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    return supabaseClient
  } catch (error) {
    console.warn('[google] supabase indisponível:', error.message)
    return null
  }
}

function readFileTokens() {
  try {
    return JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8')) || {}
  } catch {
    return {}
  }
}

function writeFileTokens(data) {
  try {
    fs.writeFileSync(TOKENS_FILE, JSON.stringify(data, null, 2))
  } catch (error) {
    console.error('[google] falha ao gravar tokens:', error.message)
  }
}

async function getStoredToken(org) {
  const client = await getSupabase()
  if (client) {
    const { data, error } = await client
      .from('google_tokens')
      .select('*')
      .eq('organization_id', org)
      .maybeSingle()
    if (!error) return data || null
    console.warn('[google] supabase get token:', error.message)
  }
  return readFileTokens()[org] || null
}

async function saveStoredToken(org, patch) {
  const current = (await getStoredToken(org)) || {}
  const record = {
    ...current,
    ...patch,
    organization_id: org,
    updated_at: new Date().toISOString(),
  }
  const client = await getSupabase()
  if (client) {
    const { error } = await client
      .from('google_tokens')
      .upsert(record, { onConflict: 'organization_id' })
    if (!error) return record
    console.warn('[google] supabase save token:', error.message)
  }
  const all = readFileTokens()
  all[org] = record
  writeFileTokens(all)
  return record
}

async function deleteStoredToken(org) {
  const client = await getSupabase()
  if (client) {
    const { error } = await client.from('google_tokens').delete().eq('organization_id', org)
    if (error) console.warn('[google] supabase delete token:', error.message)
  }
  const all = readFileTokens()
  delete all[org]
  writeFileTokens(all)
}

async function exchangeCode(code) {
  const body = new URLSearchParams({
    code,
    client_id: GOOGLE.clientId,
    client_secret: GOOGLE.clientSecret,
    redirect_uri: GOOGLE.redirectUri,
    grant_type: 'authorization_code',
  })
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error_description || data.error || `HTTP ${response.status}`)
  }
  return data
}

async function refreshAccess(refreshToken) {
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: GOOGLE.clientId,
    client_secret: GOOGLE.clientSecret,
    grant_type: 'refresh_token',
  })
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error_description || data.error || `HTTP ${response.status}`)
  }
  return data
}

async function accessTokenFor(org) {
  const record = await getStoredToken(org)
  if (!record) throw new Error('Google não conectado')
  const expiryMs = record.expiry ? new Date(record.expiry).getTime() : 0
  if (record.access_token && expiryMs > Date.now() + 60000) return record.access_token
  if (!record.refresh_token) throw new Error('Sessão do Google expirada — reconecte a conta')
  const data = await refreshAccess(record.refresh_token)
  const expiry = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000).toISOString()
  await saveStoredToken(org, { access_token: data.access_token, expiry })
  return data.access_token
}

async function googleFetch(org, url, { method = 'GET', body } = {}) {
  const token = await accessTokenFor(org)
  const headers = { Authorization: `Bearer ${token}` }
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(url, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let data = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { raw: text }
  }
  if (!response.ok) {
    const message = data?.error?.message || data?.error_description || data?.error || `Google HTTP ${response.status}`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }
  return data
}

async function fetchAccountEmail(org) {
  try {
    const data = await googleFetch(org, 'https://www.googleapis.com/oauth2/v2/userinfo')
    return data.email || ''
  } catch {
    return ''
  }
}

const pendingStates = new Map()

function createState(org) {
  const nonce = crypto.randomBytes(24).toString('hex')
  pendingStates.set(nonce, { org, exp: Date.now() + 10 * 60 * 1000 })
  for (const [key, entry] of pendingStates) {
    if (entry.exp < Date.now()) pendingStates.delete(key)
  }
  return nonce
}

function consumeState(nonce) {
  const entry = pendingStates.get(nonce)
  pendingStates.delete(nonce)
  if (!entry || entry.exp < Date.now()) return null
  return entry.org
}

function orgFrom(url) {
  return String(url.searchParams.get('org') || '').trim()
}

async function bodyOf(req, res) {
  const raw = await bodyReader(req, res)
  if (raw === null) return null
  try {
    return JSON.parse(raw || '{}')
  } catch {
    return {}
  }
}

let bodyReader = async () => '{}'

function redirectError(res, reason) {
  redirect(res, `${GOOGLE.appBaseUrl}/?google=error&reason=${encodeURIComponent(reason)}`)
}

let redirect = (res, location) => {
  res.writeHead(302, { Location: location })
  res.end()
}

export async function handleGoogleRequest(req, res, url, helpers = {}) {
  if (!url.pathname.startsWith('/google')) return false

  const json = helpers.json
  const authorized = helpers.authorized
  const readBody = helpers.readBody
  bodyReader = readBody
  if (helpers.redirect) redirect = helpers.redirect

  // Callback do Google (navegação do browser, sem token do bridge).
  if (url.pathname === '/google/oauth/callback') {
    const parsed = parseOAuthCallback(url.searchParams)
    if (!parsed.ok) {
      redirectError(res, parsed.error || 'oauth')
      return true
    }
    const org = consumeState(parsed.state)
    if (!org) {
      redirectError(res, 'state')
      return true
    }
    try {
      const tokens = await exchangeCode(parsed.code)
      const patch = {
        access_token: tokens.access_token,
        expiry: new Date(Date.now() + (Number(tokens.expires_in) || 3600) * 1000).toISOString(),
        scope: tokens.scope || GOOGLE.scopes.join(' '),
      }
      if (tokens.refresh_token) patch.refresh_token = tokens.refresh_token
      await saveStoredToken(org, patch)
      const email = await fetchAccountEmail(org)
      if (email) await saveStoredToken(org, { account_email: email })
      redirect(res, `${GOOGLE.appBaseUrl}/?google=connected&org=${encodeURIComponent(org)}`)
    } catch (error) {
      redirectError(res, error.message)
    }
    return true
  }

  if (!authorized(req, url)) {
    json(res, 401, { error: 'token inválido' })
    return true
  }

  if (url.pathname === '/google/config') {
    json(res, 200, {
      ok: true,
      configured: Boolean(GOOGLE.clientId && GOOGLE.clientSecret),
      redirectUri: GOOGLE.redirectUri,
      scopes: GOOGLE.scopes,
    })
    return true
  }

  if (url.pathname === '/google/auth/start') {
    if (!GOOGLE.clientId || !GOOGLE.clientSecret) {
      json(res, 400, { ok: false, error: 'Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env.server' })
      return true
    }
    const org = orgFrom(url)
    if (!org) {
      json(res, 400, { ok: false, error: 'org é obrigatório' })
      return true
    }
    const state = createState(org)
    const authUrl = buildGoogleAuthUrl({
      clientId: GOOGLE.clientId,
      redirectUri: GOOGLE.redirectUri,
      state,
      scopes: GOOGLE.scopes,
    })
    redirect(res, authUrl)
    return true
  }

  if (url.pathname === '/google/status') {
    const org = orgFrom(url)
    if (!org) {
      json(res, 400, { ok: false, error: 'org é obrigatório' })
      return true
    }
    try {
      const record = await getStoredToken(org)
      if (!record) {
        json(res, 200, { ok: true, connected: false })
        return true
      }
      let connected = true
      try {
        await accessTokenFor(org)
      } catch {
        connected = false
      }
      json(res, 200, {
        ok: true,
        connected,
        email: record.account_email || '',
        scope: record.scope || '',
      })
    } catch (error) {
      json(res, 200, { ok: false, connected: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/disconnect' && req.method === 'POST') {
    try {
      const body = (await bodyOf(req, res)) || {}
      const org = String(body.org || orgFrom(url) || '').trim()
      if (!org) {
        json(res, 400, { ok: false, error: 'org é obrigatório' })
        return true
      }
      const record = await getStoredToken(org)
      if (record?.refresh_token) {
        try {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(record.refresh_token)}`, { method: 'POST' })
        } catch {
        }
      }
      await deleteStoredToken(org)
      json(res, 200, { ok: true })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/calendar/events' && req.method === 'POST') {
    try {
      const body = (await bodyOf(req, res)) || {}
      const org = String(body.org || '').trim()
      if (!org || !body.event) {
        json(res, 400, { ok: false, error: 'org e event são obrigatórios' })
        return true
      }
      const data = await googleFetch(org, 'https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        body: body.event,
      })
      json(res, 200, { ok: true, event: data })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/calendar/events' && req.method === 'GET') {
    const org = orgFrom(url)
    if (!org) {
      json(res, 400, { ok: false, error: 'org é obrigatório' })
      return true
    }
    try {
      const params = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '50' })
      if (url.searchParams.get('timeMin')) params.set('timeMin', url.searchParams.get('timeMin'))
      if (url.searchParams.get('timeMax')) params.set('timeMax', url.searchParams.get('timeMax'))
      const data = await googleFetch(org, `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`)
      json(res, 200, { ok: true, events: data.items || [] })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/business/locations' && req.method === 'GET') {
    const org = orgFrom(url)
    if (!org) {
      json(res, 400, { ok: false, error: 'org é obrigatório' })
      return true
    }
    try {
      const cached = locationsCache.get(org)
      if (cached && Date.now() - cached.at < LOCATIONS_CACHE_TTL_MS) {
        json(res, 200, { ok: true, locations: cached.locations, cached: true })
        return true
      }
      const accounts = await googleFetch(org, 'https://mybusinessaccountmanagement.googleapis.com/v1/accounts')
      const locations = []
      for (const account of accounts.accounts || []) {
        const params = new URLSearchParams({
          readMask: 'name,title,storefrontAddress,metadata,phoneNumbers',
          pageSize: '100',
        })
        try {
          const data = await googleFetch(org, `https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations?${params.toString()}`)
          for (const location of data.locations || []) {
            const locationName = String(location.name || '')
            const reviewLocation = locationName.startsWith('accounts/')
              ? locationName
              : `${account.name}/${locationName}`
            locations.push({ ...location, reviewLocation })
          }
        } catch (error) {
          console.warn('[google] locations:', error.message)
        }
      }
      locationsCache.set(org, { at: Date.now(), locations })
      json(res, 200, { ok: true, locations })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/business/reviews' && req.method === 'GET') {
    const org = orgFrom(url)
    const location = String(url.searchParams.get('location') || '').trim()
    if (!org || !location) {
      json(res, 400, { ok: false, error: 'org e location são obrigatórios' })
      return true
    }
    try {
      const params = new URLSearchParams({ pageSize: '50' })
      const data = await googleFetch(org, `https://mybusiness.googleapis.com/v4/${location}/reviews?${params.toString()}`)
      json(res, 200, {
        ok: true,
        reviews: data.reviews || [],
        averageRating: Number(data.averageRating) || 0,
        totalReviewCount: Number(data.totalReviewCount) || 0,
      })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/business/reviews/reply' && req.method === 'POST') {
    try {
      const body = (await bodyOf(req, res)) || {}
      const org = String(body.org || '').trim()
      const location = String(body.location || '').trim()
      const reviewId = String(body.reviewId || '').trim()
      const comment = String(body.comment || '').trim()
      if (!org || !location || !reviewId || !comment) {
        json(res, 400, { ok: false, error: 'org, location, reviewId e comment são obrigatórios' })
        return true
      }
      const data = await googleFetch(org, `https://mybusiness.googleapis.com/v4/${location}/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: 'PUT',
        body: { comment },
      })
      json(res, 200, { ok: true, reply: data })
    } catch (error) {
      json(res, 400, { ok: false, error: error.message })
    }
    return true
  }

  if (url.pathname === '/google/business/review-link') {
    const placeId = String(url.searchParams.get('placeId') || '').trim()
    json(res, 200, { ok: true, url: reviewWriteUrl(placeId) })
    return true
  }

  json(res, 404, { ok: false, error: 'google route not found' })
  return true
}

export function googleConfigured() {
  return Boolean(GOOGLE.clientId && GOOGLE.clientSecret)
}
