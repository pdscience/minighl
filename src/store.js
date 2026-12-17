import { computed, reactive, watch } from 'vue'
import { NICHE_TEMPLATES } from './data/seed.js'
import { supabase, isSupabaseConfigured } from './lib/supabase.js'
import {
  getIntegrationSnapshot, updateIntegrations, resetIntegrations, onIntegrationsChange,
} from './lib/config.js'
import {
  generateReply, summarizeLead, extractLead, testAI, isAIConfigured,
} from './lib/ai.js'
import {
  sendText, isWhatsAppConfigured, checkConnection, getQRCode, configureWebhook,
  fetchBridgeMessages, configureWhatsApp, normalizePhone,
  getAutoReplyStatus, configureAutoReply, pauseAutoReply,
} from './lib/whatsapp.js'
import { restoreInbound, nextInbound } from './lib/inbound.js'
import { messagesByDay, messagesByRole, averageResponseMinutes, funnelConversion, revenueEstimate } from './lib/reports.js'
import { googleCalendarUrl, googleReviewUrl, pixPayload, emailCampaignPayload } from './lib/integrations.js'
import { shouldNotify, buildNotification } from './lib/notifications.js'
import { checkPermission } from './lib/admin.js'
import { getInitialTheme, applyTheme } from './lib/theme.js'
import { reviewWriteUrl, calendarEventFromCard, formatReview } from './lib/google.js'
import {
  googleAuthStartUrl, getGoogleStatus, disconnectGoogle, createCalendarEvent as createGoogleCalendarEvent,
  listBusinessLocations, listBusinessReviews, replyBusinessReview,
} from './lib/googleApi.js'
import {
  getBridgeCampaigns, createBridgeCampaign, updateBridgeCampaign,
  getBridgeCampaignContacts, getBridgeCampaignLogs,
  pauseBridgeCampaign, resumeBridgeCampaign, cancelBridgeCampaign,
  isCampaignsConfigured,
} from './lib/campaignsApi.js'
import {
  buildMessagePayload,
  buildOrganizationRows,
  fillTemplate,
  insertAuditLog,
  insertCampaignRun,
  insertMessage,
  insertTemplate,
  mergeRemoteAccounts,
  resolveInboundPhone,
} from './lib/remote.js'

const STORAGE_KEY = 'mini-ghl-state-v1'

// Contas de demonstração do seed (removidas do código). Se o estado salvo contiver
// apenas essas contas de demonstração, o estado é descartado para iniciar limpo.
const DEMO_ACCOUNT_IDS = new Set(['dourados', 'vida', 'autocenter', 'linuxis'])

function isOnlyDemoAccounts(accounts) {
  return Array.isArray(accounts) && accounts.length > 0 && accounts.every((a) => DEMO_ACCOUNT_IDS.has(a.id))
}

function restore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!Array.isArray(data.accounts) || !data.accounts.length) return null
    if (isOnlyDemoAccounts(data.accounts)) return null
    data.accounts.forEach((a) => {
      if (a.reactivation) a.reactivation.running = false
    })
    return data
  } catch {
    return null
  }
}

const saved = restore()

const state = reactive({
  accounts: saved?.accounts || [],
  activeAccountId: saved?.activeAccountId || '',
  activeView: 'dashboard',
  theme: getInitialTheme(),
  sidebarOpen: false,
  sidebarCollapsed: false,
  accountMenuOpen: false,
  toasts: [],
  selectedContactId: null,
  inboxFilter: 'all',
  tagFilter: '',
  searchContacts: '',
  reactivationTab: 'reactivation',
  proposal: '',
  templates: [],
  quickReplies: [],
  remoteMessages: [],
  auditLog: [],
  payments: [],
  emailCampaigns: [],
  scheduledMessages: [],
  google: {
    connected: false,
    email: '',
    scope: '',
    locations: [],
    reviews: [],
    reviewStats: { average: 0, count: 0 },
    loading: false,
    error: null,
  },
  campaigns: {
    list: [],
    contacts: [],
    logs: [],
    summary: {},
    loading: false,
    error: null,
  },
  integrations: getIntegrationSnapshot(),
  whatsappStatus: { state: 'idle', label: 'Verificando conexão…', ok: false },
  bridgeHealth: null,
  autoReply: {
    available: false, enabled: false, dryRun: false, allContacts: false,
    allowlist: [], baseline: false, appOnline: false, paused: 0,
    stats: {}, config: {}, loading: false, error: null,
  },
  qrCode: '',
  inbound: restoreInbound(saved?.inbound),
  pollingInbox: false,
  auth: {
    session: null,
    user: null,
    role: 'atendente',
    orgRoles: {},
    orgUsers: {},
    loading: isSupabaseConfigured,
    error: null,
    ready: false,
    demo: false,
  },
  notifications: {
    enabled: false,
    permission: typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  },
})

function can(action) {
  if (!state.auth.session) return true
  return checkPermission(state.auth.role, action)
}

const EMPTY_ACCOUNT = {
  id: '',
  name: '',
  niche: '',
  brand: '#f99c00',
  short: 'MG',
  aiEnabled: true,
  contacts: [],
  funnel: [],
  data: { settings: {} },
  settings: { assistant: '', knowledge: '', tone: '', template: '', brand: '#f99c00' },
  google: {},
  reactivation: {
    fileName: '',
    campaign: '',
    message: '',
    sent: 0,
    replies: 0,
    booked: 0,
    progress: 0,
    running: false,
  },
  insights: { headline: '', bullets: [] },
  opportunities: [],
  kpis: [],
}

const activeAccount = computed(() => {
  const acc = state.accounts.find((a) => a.id === state.activeAccountId)
  if (acc) return acc
  const first = state.accounts[0]
  if (first) return first
  return { ...EMPTY_ACCOUNT }
})
const brand = computed(() => activeAccount.value?.settings?.brand || activeAccount.value?.brand || '#f99c00')
const selectedContact = computed(() =>
  activeAccount.value?.contacts.find((c) => c.id === state.selectedContactId) || activeAccount.value?.contacts[0],
)
const filteredContacts = computed(() => {
  let list = activeAccount.value?.contacts || []
  if (state.inboxFilter === 'ai') list = list.filter((c) => c.status === 'ai')
  else if (state.inboxFilter === 'human') list = list.filter((c) => c.status === 'human')
  if (state.tagFilter) list = list.filter((c) => Array.isArray(c.tags) && c.tags.includes(state.tagFilter))
  return list
})

const dispatchTimers = new Map()
let toastSeq = 0

watch(
  () => [brand.value, activeAccount.value?.settings?.assistant],
  ([color]) => {
    if (!color) return
    document.documentElement.style.setProperty('--brand', color)
    document.documentElement.style.setProperty('--brand-soft', `${color}14`)
    document.documentElement.style.setProperty('--brand-ring', `${color}33`)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', color)
  },
  { immediate: true },
)

watch(
  () => JSON.stringify({ accounts: state.accounts, activeAccountId: state.activeAccountId, inbound: state.inbound }),
  (serialized) => {
    try {
      localStorage.setItem(STORAGE_KEY, serialized)
    } catch {
    }
    persistRemote()
  },
)

let persistTimer = null

async function loadRemote(session) {
  if (!supabase || !session) return
  try {
    const { data: memberships } = await supabase
      .from('memberships')
      .select('organization_id, role')
      .eq('user_id', session.user.id)
    const list = memberships || []
    state.auth.orgRoles = Object.fromEntries(list.map((m) => [m.organization_id, m.role]))
    state.auth.role = state.auth.orgRoles[state.activeAccountId] || list[0]?.role || 'atendente'

    const { data, error: e } = await supabase.from('organizations').select('id, name, data')
    if (e) throw e
    const merged = mergeRemoteAccounts(state.accounts, data, state.auth.orgRoles, state.activeAccountId)
    state.accounts = merged.accounts
    state.activeAccountId = merged.activeAccountId
    state.auth.role = state.auth.orgRoles[state.activeAccountId] || 'atendente'
    state.selectedContactId = state.accounts.find((a) => a.id === state.activeAccountId)?.contacts?.[0]?.id || null

    // Carregar usuários de cada organização
    const orgIds = state.accounts.map((a) => a.id)
    if (orgIds.length > 0) {
      const { data: orgMembers } = await supabase
        .from('memberships')
        .select('organization_id, user_id, role')
        .in('organization_id', orgIds)
      const memberIds = [...new Set((orgMembers || []).map((m) => m.user_id))]
      let profileRows = []
      if (memberIds.length) {
        const pq = await supabase.from('profiles').select('id, email, full_name').in('id', memberIds)
        if (!pq.error) profileRows = pq.data || []
        else {
          const fb = await supabase.from('profiles').select('id, full_name').in('id', memberIds)
          profileRows = fb.data || []
        }
      }
      const orgUsersMap = {}
      for (const row of orgMembers || []) {
        if (!orgUsersMap[row.organization_id]) orgUsersMap[row.organization_id] = []
        const profile = profileRows.find((pr) => pr.id === row.user_id)
        orgUsersMap[row.organization_id].push({
          userId: row.user_id,
          role: row.role,
          email: profile?.email || profile?.full_name || '',
        })
      }
      state.auth.orgUsers = orgUsersMap
    }

    // Carregar templates de mensagem da organização ativa
    if (state.activeAccountId) {
      const { data: templates } = await supabase
        .from('message_templates')
        .select('id, name, text')
        .eq('organization_id', state.activeAccountId)
        .order('name')
      state.templates = templates || []

      const { data: quickReplies } = await supabase
        .from('quick_replies')
        .select('id, shortcut, text')
        .eq('organization_id', state.activeAccountId)
        .order('shortcut')
      state.quickReplies = quickReplies || []

      const { data: scheduled } = await supabase
        .from('scheduled_messages')
        .select('id, contact_id, body, send_at, status')
        .eq('organization_id', state.activeAccountId)
        .eq('status', 'pending')
        .order('send_at')
      state.scheduledMessages = scheduled || []

      const { data: remoteMessages } = await supabase
        .from('messages')
        .select('id, author_role, body, created_at, contact_id')
        .eq('organization_id', state.activeAccountId)
        .order('created_at', { ascending: true })
        .limit(500)
      state.remoteMessages = remoteMessages || []
    }

    const seedRows = buildOrganizationRows(
      state.accounts.filter((a) => merged.emptyIds.includes(a.id)),
      state.auth.orgRoles,
      new Date().toISOString(),
    )
    if (seedRows.length) {
      const { error: se } = await supabase.from('organizations').upsert(seedRows, { onConflict: 'id' })
      if (!se) toast('Dados demo salvos no Supabase')
    }

    state.auth.ready = true
  } catch (err) {
    state.auth.error = err?.message || 'Falha ao carregar dados remotos'
  }
}

async function persistRemote() {
  if (!supabase || !state.auth.session) return
  clearTimeout(persistTimer)
  persistTimer = setTimeout(async () => {
    const rows = buildOrganizationRows(state.accounts, state.auth.orgRoles, new Date().toISOString())
    if (!rows.length) return
    const { error: e } = await supabase.from('organizations').upsert(rows, { onConflict: 'id' })
    if (e) toast(`Não foi possível salvar no Supabase: ${e.message}`, 'warning')
  }, 700)
}

async function signIn(email, password) {
  if (!supabase) return
  state.auth.loading = true
  state.auth.error = null
  const { error: e } = await supabase.auth.signInWithPassword({ email, password })
  if (e) state.auth.error = e.message
  state.auth.loading = false
}

async function signUp(email, password, fullName) {
  if (!supabase) return
  state.auth.loading = true
  state.auth.error = null
  const { error: e } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  })
  if (e) state.auth.error = e.message
  else toast('Conta criada. Verifique seu e-mail se a confirmação estiver ativa.')
  state.auth.loading = false
}

async function signOut() {
  if (supabase) {
    await supabase.auth.signOut()
  }
  state.auth.session = null
  state.auth.user = null
  state.auth.ready = false
  state.auth.orgRoles = {}
  state.auth.orgUsers = {}
  state.auth.role = 'atendente'
  localStorage.removeItem('mini-ghl-state-v1')
  localStorage.removeItem('mini-ghl-integrations-v1')
  state.accounts = []
  state.activeAccountId = null
  state.inbox = { seen: [], lastTs: 0 }
  toast('Você saiu da conta')
}

async function initAuth() {
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  const session = data.session || null
  state.auth.session = session
  state.auth.user = session?.user || null
  state.auth.loading = false
  if (session) {
    await loadRemote(session)
  }
  supabase.auth.onAuthStateChange(async (_event, next) => {
    state.auth.session = next
    state.auth.user = next?.user || null
    state.auth.loading = false
    if (next) {
      await loadRemote(next)
    } else {
      state.auth.ready = false
      state.auth.orgRoles = {}
    }
  })
}

initAuth()

function toast(text, type = 'success') {
  const id = ++toastSeq
  state.toasts.push({ id, text, type })
  setTimeout(() => {
    const i = state.toasts.findIndex((t) => t.id === id)
    if (i !== -1) state.toasts.splice(i, 1)
  }, 4800)
}

function setView(view) {
  state.activeView = view
  state.sidebarOpen = false
  state.accountMenuOpen = false
}

function selectAccount(id) {
  if (id === state.activeAccountId) {
    state.accountMenuOpen = false
    return
  }
  state.activeAccountId = id
  state.auth.role = state.auth.orgRoles[id] || 'atendente'
  state.selectedContactId = activeAccount.value.contacts[0]?.id || null
  state.proposal = ''
  state.accountMenuOpen = false

  // Garante que a conta use o template/assistente correto com base no template atual,
  // mesmo quando os dados vieram do Supabase (que podem estar desatualizados).
  const acc = activeAccount.value
  acc.settings = acc.settings || {}
  const templateKey = acc.settings.template || acc.nicheKey
  // Força a conta Linuxis a usar o template marketing (assistente Linus)
  const isLinuxis = acc.id === 'linuxis' || acc.name === 'Linuxis'
  const desiredTemplate = isLinuxis ? 'marketing' : templateKey
  const def = NICHE_TEMPLATES[desiredTemplate]
  if (def) {
    acc.settings.template = desiredTemplate
    acc.settings.knowledge = def.knowledge
    acc.settings.assistant = def.assistant
    acc.settings.tone = def.tone
    acc.niche = def.label
  }

  toast(`Agora você está em ${activeAccount.value.name}`)
}

function toggleAI() {
  const a = activeAccount.value
  a.aiEnabled = !a.aiEnabled
  toast(a.aiEnabled ? 'IA ativada — atendendo automaticamente' : 'IA pausada — conversas com atendente humano', a.aiEnabled ? 'success' : 'warning')
}

async function moveCard(cardId, fromStage, toStage) {
  const funnel = activeAccount.value.funnel
  const source = funnel[fromStage]
  const target = funnel[toStage]
  if (!source || !target || fromStage === toStage) return
  const index = source.cards.findIndex((c) => c.id === cardId)
  if (index === -1) return
  const [card] = source.cards.splice(index, 1)
  target.cards.push(card)
  if (toStage === funnel.length - 1) {
    if (supabase && state.auth.session) {
      const result = await insertAuditLog(supabase, {
        organization_id: activeAccount.value.id,
        user_id: state.auth.user?.id,
        action: 'funnel.completed',
        payload: { card: card.name, stage: target.title },
      })
      if (result.error) {
        toast(`Falha ao gravar auditoria no Supabase: ${result.error}`, 'warning')
      } else {
        toast('Gatilho acionado: Pedido de avaliação Google agendado para daqui a 2h', 'trigger')
      }
    } else {
      toast('Gatilho acionado (sem salvar no Supabase)', 'warning')
    }
  } else {
    toast(`${card.name} avançou para “${target.title}”`)
  }
}

function advanceCard(stageIndex, cardId) {
  const funnel = activeAccount.value.funnel
  if (stageIndex < funnel.length - 1) moveCard(cardId, stageIndex, stageIndex + 1)
}

async function addCardToFunnel(cardData) {
  const account = activeAccount.value
  if (!account) return

  const funnel = account.funnel || []
  let firstStage = funnel[0]

  if (!firstStage || !firstStage.cards) {
    firstStage = { id: 's0', title: 'Novo Lead (IA)', hint: 'Entrou pelo WhatsApp', cards: [] }
    funnel.push(firstStage)
  }

  const newCard = {
    id: `card-${Date.now()}`,
    name: cardData.name || 'Novo Lead',
    phone: cardData.phone || '',
    service: cardData.service || 'Consulta',
    summary: cardData.summary || 'Lead adicionado pelo funil',
    time: 'agora',
  }

  firstStage.cards.push(newCard)

  toast(`Novo lead adicionado: ${newCard.name}`, 'ai')
  await persistRemote()

  // Garante persistência imediata no Supabase
  if (supabase && state.auth.session) {
    const result = await supabase.from('organizations').upsert({
      id: account.id,
      name: account.name,
      slug: account.id,
      niche: account.niche,
      brand_color: account.brand,
      data: account,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    if (result.error) {
      toast(`Falha ao salvar lead no Supabase: ${result.error.message}`, 'warning')
    }
  }
}

function selectContact(id) {
  state.selectedContactId = id
  state.proposal = ''
}

async function persistAiReply(accountId, contactId, text) {
  if (!supabase || !state.auth.session) return
  const payload = buildMessagePayload(accountId, contactId, 'ai', text)
  if (!payload) return
  const result = await insertMessage(supabase, payload)
  if (result.error) {
    toast(`Falha ao gravar resposta da IA: ${result.error}`, 'warning')
  }
}

async function sendMessage(text) {
  const clean = (text || '').trim()
  if (!clean || !selectedContact.value) return
  const now = new Date()
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const contact = selectedContact.value
  const account = activeAccount.value
  contact.messages.push({ from: 'human', text: clean, time })

  if (supabase && state.auth.session) {
    const result = await insertMessage(supabase, {
      organization_id: account.id,
      contact_id: contact.id,
      author_role: 'human',
      body: clean,
    })
    if (result.error) {
      toast(`Falha ao gravar mensagem no Supabase: ${result.error}`, 'warning')
    }
  }

  if (isWhatsAppConfigured()) {
    const result = await sendText(contact.phone, clean)
    toast(result.ok ? 'Mensagem enviada pelo WhatsApp' : 'WhatsApp indisponível — mensagem registrada internamente', result.ok ? 'success' : 'warning')
  }

  if (contact.status === 'ai' && account.aiEnabled) {
    const wasConfigured = isAIConfigured()
    const reply = await generateReply({ account, contact, userText: clean })
    setTimeout(async () => {
      contact.messages.push({ from: 'ai', text: reply.text, time })
      await persistAiReply(account.id, contact.id, reply.text)
      if (reply.source !== 'simulado') {
        if (isWhatsAppConfigured()) sendText(contact.phone, reply.text)
        toast(`Resposta gerada pela IA (${reply.source})`, 'ai')
      }
    }, wasConfigured ? 350 : 1100)
  }
}

function takeOver() {
  const contact = selectedContact.value
  if (!contact) return
  contact.status = 'human'
  contact.messages.push({ from: 'system', text: 'Atendente assumiu a conversa — IA pausada para este contato.', time: 'agora' })
  if (contact.phone && state.integrations.whatsapp.bridgeUrl) pauseAutoReply(contact.phone, 240)
  toast(`Você assumiu a conversa com ${contact.name}`, 'warning')
}

function handBackToAI() {
  const contact = selectedContact.value
  if (!contact) return
  contact.status = 'ai'
  contact.messages.push({ from: 'system', text: 'Conversa devolvida para a IA.', time: 'agora' })
  if (contact.phone && state.integrations.whatsapp.bridgeUrl) pauseAutoReply(contact.phone, 0)
  toast(`IA voltou a atender ${contact.name}`)
}

async function generateProposal() {
  const c = selectedContact.value
  if (!c) return
  const account = activeAccount.value
  const t = NICHE_TEMPLATES[account.settings.template] || NICHE_TEMPLATES.odontologia
  const fallback = `${account.settings.assistant} • Resumo rápido para ${c.name}\n\nInteresse: ${c.lead.interest}\n${c.lead.fieldLabel}: ${c.lead.fieldValue}\nUrgência: ${c.lead.urgency}\nMelhor horário: ${c.lead.bestTime}\nOrigem: ${c.lead.origin}\n\nProposta sugerida: ${t.aiMessage.replace('{nome}', c.name.split(' ')[0])}\n\nValor estimado: ${c.lead.value}`
  state.proposal = isAIConfigured() ? 'Gerando resumo com IA…' : fallback
  const result = await summarizeLead({ account, contact: c })
  state.proposal = isAIConfigured() ? result.text : fallback
  toast(result.source === 'simulado' ? 'Resumo rápido gerado' : `Resumo gerado pela IA (${result.source})`, 'ai')
}

function copyProposal() {
  if (!state.proposal) return
  navigator.clipboard?.writeText(state.proposal).then(
    () => toast('Resumo copiado para a área de transferência'),
    () => toast('Não foi possível copiar automaticamente', 'warning'),
  )
}

function startReactivation() {
  const a = activeAccount.value
  const r = a.reactivation
  if (r.running) return
  if (!r.fileName) {
    toast('Carregue uma lista antes de iniciar o disparo', 'warning')
    return
  }
  r.running = true
  r.progress = 0
  const accountId = a.id
  let busy = false
  const timer = setInterval(async () => {
    if (busy) return
    const current = state.accounts.find((x) => x.id === accountId)
    if (!current) return clearInterval(timer)
    busy = true
    const rr = current.reactivation
    rr.progress = Math.min(100, rr.progress + 2)
    rr.sent = Math.min(15, Math.round((rr.progress / 100) * 15))
    rr.replies = Math.round(rr.sent * 0.47)
    rr.booked = Math.round(rr.replies * 0.36)
    if (rr.progress >= 100) {
      clearInterval(timer)
      dispatchTimers.delete(accountId)
      rr.running = false
      if (supabase && state.auth.session) {
        const result = await insertCampaignRun(supabase, {
          organization_id: accountId,
          campaign: rr.campaign,
          total: 15,
          sent: rr.sent,
          replies: rr.replies,
          booked: rr.booked,
          status: 'done',
        })
        if (result.error) {
          toast(`Falha ao gravar campanha no Supabase: ${result.error}`, 'warning')
        } else {
          toast('Disparo concluído: 15 mensagens enviadas, 7 respostas e 2 reagendamentos', 'trigger')
        }
      } else {
        toast('Disparo concluído (sem salvar no Supabase)', 'warning')
      }
    }
    busy = false
  }, 80)
  dispatchTimers.set(accountId, timer)
}

function applyTemplate(key) {
  const t = NICHE_TEMPLATES[key]
  if (!t) return
  const s = activeAccount.value.settings
  s.template = key
  s.knowledge = t.knowledge
  s.assistant = t.assistant
  s.tone = t.tone
  toast(`Template ${t.label} aplicado — prompts e regras atualizados`, 'ai')
}

function saveSettings(draft) {
  if (!can('manage_organizations')) {
    toast('Apenas administradores podem alterar configurações da empresa', 'warning')
    return
  }
  Object.assign(activeAccount.value.settings, draft)
  activeAccount.value.brand = draft.brand
  activeAccount.value.niche = NICHE_TEMPLATES[draft.template]?.label || activeAccount.value.niche
  toast('Configurações salvas e aplicadas em tempo real')
  if (state.integrations.whatsapp.bridgeUrl) saveAutoReply({}, { silent: true })
}

function syncIntegrations() {
  state.integrations = getIntegrationSnapshot()
}

async function refreshWhatsAppStatus() {
  state.whatsappStatus = await checkConnection()
  return state.whatsappStatus
}

function autoReplyPrompt(account) {
  const t = NICHE_TEMPLATES[account?.settings?.template] || NICHE_TEMPLATES.odontologia
  const s = account?.settings || {}
  return [
    `Você é ${s.assistant || t.assistant}, assistente virtual de ${account?.name || 'um negócio local'}.`,
    `Nicho: ${account?.niche || t.label}. Tom de voz: ${s.tone || t.tone}.`,
    'Responda sempre em Português do Brasil, de forma humanizada e objetiva.',
    `Base de conhecimento da empresa: ${s.knowledge || t.knowledge}`,
    'Se o cliente pedir algo fora desse contexto, avise que um atendente humano vai continuar o atendimento.',
  ].join('\n')
}

function autoReplyPayload(account, patch = {}) {
  return {
    prompt: autoReplyPrompt(account),
    assistantName: account?.settings?.assistant || 'Assistente',
    ...patch,
  }
}

function applyAutoReplyStatus(result) {
  Object.assign(state.autoReply, {
    available: true,
    enabled: Boolean(result.enabled),
    dryRun: Boolean(result.dryRun),
    allContacts: Boolean(result.allContacts),
    allowlist: Array.isArray(result.allowlist) ? result.allowlist : [],
    baseline: Boolean(result.baseline),
    appOnline: Boolean(result.appOnline),
    paused: Number(result.paused || 0),
    stats: result.stats || {},
    config: result.config || {},
    loading: false,
    error: null,
  })
}

async function refreshAutoReply() {
  if (!state.integrations.whatsapp.bridgeUrl) return { ok: false, reason: 'bridge-not-configured' }
  const result = await getAutoReplyStatus()
  if (result.ok) applyAutoReplyStatus(result)
  else Object.assign(state.autoReply, { available: false, loading: false, error: result.error || result.reason || 'offline' })
  return result
}

async function saveAutoReply(patch = {}, { silent = false } = {}) {
  if (!state.integrations.whatsapp.bridgeUrl) {
    if (!silent) toast('Detecte o bridge antes de ativar a resposta automática', 'warning')
    return { ok: false, error: 'bridge-offline' }
  }
  state.autoReply.loading = true
  const result = await configureAutoReply(autoReplyPayload(activeAccount.value, patch))
  state.autoReply.loading = false
  if (!result.ok) {
    state.autoReply.error = result.error || 'falha ao salvar'
    if (!silent) toast(result.error || 'Falha ao salvar resposta automática', 'warning')
    return result
  }
  applyAutoReplyStatus(result)
  if (!silent) toast(result.enabled ? 'Resposta automática ativada no bridge' : 'Resposta automática desativada', result.enabled ? 'ai' : 'warning')
  return result
}

function saveIntegrations(patch = {}) {
  if (!can('manage_integrations')) {
    toast('Apenas administradores podem alterar integrações', 'warning')
    return
  }
  updateIntegrations(patch)
  syncIntegrations()
  toast('Integrações salvas e aplicadas em tempo real', 'ai')
  refreshWhatsAppStatus()
}

function resetIntegrationDefaults() {
  resetIntegrations()
  syncIntegrations()
  state.qrCode = ''
  toast('Integrações restauradas para os valores do .env', 'warning')
  refreshWhatsAppStatus()
}

async function loadQRCode() {
  const result = await getQRCode()
  state.qrCode = result.ok ? result.qrcode : ''
  toast(result.ok ? 'QR Code gerado — leia com o WhatsApp' : (result.error || 'QR indisponível'), result.ok ? 'ai' : 'warning')
  return result
}

async function detectBridge(url) {
  const base = String(url || state.integrations.whatsapp.bridgeUrl || 'http://localhost:4300').replace(/\/$/, '')
  try {
    const response = await fetch(`${base}/health`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const health = await response.json()
    configureWhatsApp({ bridgeUrl: base })
    syncIntegrations()
    state.bridgeHealth = health
    toast(
      health.evolution?.configured
        ? `Bridge conectado · Evolution ${health.evolution.instance || ''}`.trim()
        : 'Bridge conectado — falta configurar EVOLUTION_* no servidor',
      health.evolution?.configured ? 'ai' : 'warning',
    )
    await refreshWhatsAppStatus()
    await refreshAutoReply()
    if (state.autoReply.available) await saveAutoReply({}, { silent: true })
    return { ok: true, health, url: base }
  } catch (error) {
    state.bridgeHealth = null
    toast('Bridge não encontrado — rode "npm run bridge" na pasta do projeto', 'warning')
    return { ok: false, error: error?.message || 'bridge-offline' }
  }
}

async function saveWebhook(url) {
  const result = await configureWebhook(url)
  if (result.ok) configureWhatsApp({ webhookUrl: result.url })
  syncIntegrations()
  toast(result.ok ? 'Webhook configurado na Evolution API' : (result.error || 'Falha ao configurar webhook'), result.ok ? 'success' : 'warning')
  return result
}

async function testAIConnection() {
  const result = await testAI()
  toast(result.ok ? `IA OK · ${result.provider}/${result.model}` : (result.error || 'Falha no teste'), result.ok ? 'ai' : 'warning')
  return result
}

function nowTime() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function buildInboundContact(msg, account) {
  const t = NICHE_TEMPLATES[account.settings.template] || NICHE_TEMPLATES.odontologia
  return {
    id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: msg.name || 'Contato WhatsApp',
    phone: msg.phone || '',
    lid: msg.lid || '',
    status: 'ai',
    color: account.settings.brand || '#f99c00',
    unread: 1,
    messages: [],
    lead: {
      interest: 'A definir pela IA',
      fieldLabel: t.fieldLabel,
      fieldValue: t.fieldOptions[0],
      urgency: t.urgencyOptions[t.urgencyOptions.length - 1],
      bestTime: 'A definir',
      origin: 'WhatsApp',
      value: 'A calcular',
    },
  }
}

async function ingestInbound(msg) {
  const account = activeAccount.value
  if (!account) return
  const lidDigits = String(msg.lid || '').split('@')[0]
  let contact = account.contacts.find((c) => {
    if (c.phone && normalizePhone(c.phone) === normalizePhone(msg.phone)) return true
    if (!msg.lid) return false
    if (String(c.lid || '') === String(msg.lid)) return true
    return String(c.phone || '').includes('@lid') && lidDigits && String(c.phone).split('@')[0] === lidDigits
  })
  if (!contact) {
    contact = buildInboundContact(msg, account)
    account.contacts.unshift(contact)
    toast(`Novo contato via WhatsApp: ${contact.name}`, 'ai')
  }
  // Se a mensagem traz um JID LID e o contato existente só tem dígitos
  // (salvo antes do suporte a LID), atualiza para o JID — senão a resposta
  // não chega (Evolution rejeita LID só-dígitos). Se o bridge resolveu o
  // número real (senderPn/remoteJidAlt), promove o contato @lid para ele.
  if (msg.lid) contact.lid = msg.lid
  const incomingPhone = String(msg.phone || '')
  const incomingIsRealNumber = incomingPhone.endsWith('@s.whatsapp.net')
    || (!incomingPhone.includes('@') && normalizePhone(incomingPhone).length >= 12)
  if (incomingIsRealNumber && String(contact.phone || '').includes('@lid')) {
    contact.phone = incomingPhone
  } else {
    contact.phone = resolveInboundPhone(contact.phone, msg.phone)
  }
  contact.messages.push({ from: 'contact', text: msg.text, time: nowTime() })
  contact.unread = (contact.unread || 0) + 1
  useStore().notifyNewMessage(contact.name, msg.text)

  if (account.aiEnabled && contact.status === 'ai') {
    const wasConfigured = isAIConfigured()
    const reply = await generateReply({ account, contact, userText: msg.text })
    setTimeout(async () => {
      contact.messages.push({ from: 'ai', text: reply.text, time: nowTime() })
      await persistAiReply(account.id, contact.id, reply.text)
      if (reply.source !== 'simulado' && isWhatsAppConfigured()) {
        const sent = await sendText(contact.phone, reply.text)
        if (sent.ok) toast(`IA respondeu ${contact.name} no WhatsApp`, 'ai')
        else toast(`Resposta da IA não entregue no WhatsApp (${sent.reason || sent.error || 'erro de envio'})`, 'warning')
      }
    }, wasConfigured ? 300 : 800)

    const fields = await extractLead({ account, contact })
    if (fields) {
      if (fields.interest) contact.lead.interest = fields.interest
      if (fields.fieldValue) contact.lead.fieldValue = fields.fieldValue
      if (fields.urgency) contact.lead.urgency = fields.urgency
      if (fields.bestTime) contact.lead.bestTime = fields.bestTime
      if (fields.summary) contact.lead.summary = fields.summary
    }
  }
}

async function pollInbound() {
  if (state.pollingInbox || !state.integrations.whatsapp.bridgeUrl) return
  state.pollingInbox = true
  try {
    const result = await fetchBridgeMessages(state.inbound.lastTs)
    if (!result.ok || !result.messages.length) return
    for (const msg of result.messages) {
      const next = nextInbound(state.inbound, msg)
      state.inbound = next.state
      if (!next.ingest) continue
      await ingestInbound(msg)
    }
  } finally {
    state.pollingInbox = false
  }
}

let pollTimer = null

function startInboxPolling() {
  if (pollTimer) return
  pollTimer = setInterval(pollInbound, 7000)
  pollInbound()
  toast('Inbox do WhatsApp em sincronização automática', 'ai')
}

function stopInboxPolling() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

let scheduledTimer = null

async function processScheduledMessages() {
  if (!supabase || !state.auth.session) return
  try {
    const nowIso = new Date().toISOString()
    const { data } = await supabase
      .from('scheduled_messages')
      .select('id, organization_id, contact_id, body')
      .eq('status', 'pending')
      .lte('send_at', nowIso)
      .limit(20)
    if (!data || !data.length) return
    for (const item of data) {
      const account = state.accounts.find((a) => a.id === item.organization_id)
      const contact = account?.contacts.find((c) => c.id === item.contact_id)
      if (contact && isWhatsAppConfigured()) {
        await sendText(contact.phone, item.body)
      }
      await supabase.from('scheduled_messages').update({ status: 'sent' }).eq('id', item.id)
    }
    useStore().loadScheduledMessages()
  } catch (error) {
    console.error('Erro ao processar mensagens agendadas:', error)
  }
}

function startScheduledPolling() {
  if (scheduledTimer) return
  scheduledTimer = setInterval(processScheduledMessages, 30000)
  processScheduledMessages()
}

onIntegrationsChange(() => {
  syncIntegrations()
  if (state.integrations.whatsapp.bridgeUrl) startInboxPolling()
  else stopInboxPolling()
  refreshWhatsAppStatus()
  refreshAutoReply()
})

if (state.integrations.whatsapp.bridgeUrl) startInboxPolling()
refreshWhatsAppStatus()
refreshAutoReply()
startScheduledPolling()

if (state.integrations.whatsapp.bridgeUrl) {
  getGoogleStatus(state.activeAccountId)
    .then((result) => {
      state.google.connected = Boolean(result.connected)
      state.google.email = result.email || ''
      state.google.scope = result.scope || ''
      state.google.error = result.ok ? null : (result.error || null)
    })
    .catch(() => {})
}

export function useStore() {
  return {
    state,
    activeAccount,
    brand,
    selectedContact,
    filteredContacts,
    can,
    toggleTheme() {
      state.theme = applyTheme(state.theme === 'dark' ? 'light' : 'dark')
      return state.theme
    },
    toast,
    setView,
    selectAccount,
    toggleAI,
    moveCard,
    advanceCard,
    addCardToFunnel,
    selectContact,
    sendMessage,
    takeOver,
    handBackToAI,
    generateProposal,
    copyProposal,
    startReactivation,
    applyTemplate,
    saveSettings,
    saveIntegrations,
    resetIntegrationDefaults,
    refreshWhatsAppStatus,
    refreshAutoReply,
    saveAutoReply,
    loadQRCode,
    saveWebhook,
    detectBridge,
    testAIConnection,
    startInboxPolling,
    stopInboxPolling,
    isCampaignsConfigured,
    signIn,
    signUp,
    signOut,

    async addUserToOrganization(email, role = 'atendente') {
      if (!supabase || !state.auth.session) return
      if (!can('manage_users')) {
        toast('Apenas administradores podem adicionar usuários', 'warning')
        return
      }
      try {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, email, full_name')
          .ilike('email', email.trim())
          .limit(1)
        if (profileError || !profiles || profiles.length === 0) {
          toast('Usuário não encontrado. Peça para a pessoa criar a conta no app primeiro (tela de login, Criar conta).', 'warning')
          return
        }
        const userId = profiles[0].id
        const { data: existing } = await supabase
          .from('memberships')
          .select('user_id')
          .eq('organization_id', state.activeAccountId)
          .eq('user_id', userId)
          .limit(1)
        if (existing && existing.length > 0) {
          toast('Usuário já é membro desta organização', 'warning')
          return
        }
        const { error: insertError } = await supabase
          .from('memberships')
          .insert({ organization_id: state.activeAccountId, user_id: userId, role })
        if (insertError) {
          toast(`Erro ao adicionar usuário: ${insertError.message}`, 'warning')
          return
        }
        await loadOrganizationUsers()
        toast('Usuário adicionado com sucesso', 'success')
      } catch (error) {
        toast(`Erro ao adicionar usuário: ${error.message}`, 'warning')
      }
    },

    async removeUserFromOrganization(userId) {
      if (!supabase || !state.auth.session) return
      if (!can('manage_users')) {
        toast('Apenas administradores podem remover usuários', 'warning')
        return
      }
      try {
        if (userId === state.auth.user?.id) {
          toast('Não é possível remover a si mesmo', 'warning')
          return
        }
        const { error } = await supabase
          .from('memberships')
          .delete()
          .eq('organization_id', state.activeAccountId)
          .eq('user_id', userId)
        if (error) {
          toast('Erro ao remover usuário', 'warning')
          return
        }
        await loadOrganizationUsers()
        toast('Usuário removido com sucesso', 'success')
      } catch (error) {
        toast(`Erro ao remover usuário: ${error.message}`, 'warning')
      }
    },

    async loadOrganizationUsers() {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      try {
        const { data: users } = await supabase
          .from('memberships')
          .select('user_id, role, created_at')
          .eq('organization_id', state.activeAccountId)
        const userIds = (users || []).map((u) => u.user_id)
        if (!userIds.length) {
          state.auth.orgUsers = []
          return
        }
        let profileRows = []
        const profilesQuery = await supabase
          .from('profiles')
          .select('id, email, full_name')
          .in('id', userIds)
        if (!profilesQuery.error) {
          profileRows = profilesQuery.data || []
        } else {
          const fallback = await supabase.from('profiles').select('id, full_name').in('id', userIds)
          profileRows = fallback.data || []
        }
        state.auth.orgUsers = (users || []).map((u) => {
          const profile = profileRows.find((pr) => pr.id === u.user_id)
          return { ...u, email: profile?.email || profile?.full_name || '', createdAt: u.created_at }
        })
      } catch (error) {
        console.error('Erro ao carregar usuários:', error)
      }
    },

    async loadAuditLog() {
      if (!supabase || !state.auth.session) return
      try {
        const orgIds = state.accounts.map((a) => a.id)
        if (!orgIds.length) {
          state.auditLog = []
          return
        }
        const { data } = await supabase
          .from('audit_log')
          .select('id, organization_id, user_id, action, payload, created_at')
          .in('organization_id', orgIds)
          .order('created_at', { ascending: false })
          .limit(200)
        state.auditLog = data || []
      } catch (error) {
        console.error('Erro ao carregar auditoria:', error)
      }
    },

    async enableNotifications() {
      if (typeof Notification === 'undefined') {
        toast('Notificações não suportadas neste navegador', 'warning')
        return false
      }
      const permission = await Notification.requestPermission()
      state.notifications.permission = permission
      state.notifications.enabled = permission === 'granted'
      toast(permission === 'granted' ? 'Notificações ativadas' : 'Permissão negada', permission === 'granted' ? 'success' : 'warning')
      return permission === 'granted'
    },

    notifyNewMessage(contactName, text) {
      if (!shouldNotify(state.notifications.enabled, state.notifications.permission)) return
      const { title, body } = buildNotification(contactName, text)
      try {
        new Notification(title, { body, icon: './icon.svg', tag: 'mini-ghl-message' })
      } catch {
      }
    },

    importContacts(rows = []) {
      const account = activeAccount.value
      if (!account) return 0
      if (!can('manage_organizations')) {
        toast('Apenas administradores podem importar contatos', 'warning')
        return 0
      }
      const contacts = Array.isArray(account.contacts) ? account.contacts : []
      const existingPhones = new Set(contacts.map((c) => normalizePhone(c.phone)).filter(Boolean))
      let added = 0
      for (const row of Array.isArray(rows) ? rows : []) {
        const name = String(row.name || '').trim()
        if (!name) continue
        const phone = normalizePhone(row.phone)
        if (phone && existingPhones.has(phone)) continue
        const contact = buildInboundContact({ name, phone: row.phone || '' }, account)
        contact.status = 'ai'
        contact.unread = 0
        if (row.interest) contact.lead.interest = row.interest
        contacts.unshift(contact)
        if (phone) existingPhones.add(phone)
        added++
      }
      account.contacts = contacts
      if (added) persistRemote()
      return added
    },

    addContactTag(contactId, tag) {
      const account = activeAccount.value
      if (!account) return
      const clean = String(tag || '').trim()
      if (!clean) return
      const contact = account.contacts.find((c) => c.id === contactId)
      if (!contact) return
      const tags = Array.isArray(contact.tags) ? contact.tags : []
      if (tags.includes(clean)) return
      contact.tags = [...tags, clean]
      persistRemote()
    },

    removeContactTag(contactId, tag) {
      const account = activeAccount.value
      if (!account) return
      const contact = account.contacts.find((c) => c.id === contactId)
      if (!contact) return
      contact.tags = (Array.isArray(contact.tags) ? contact.tags : []).filter((t) => t !== tag)
      persistRemote()
    },

    async deleteContactData(contactId) {
      if (!contactId) return
      if (!can('delete_contacts')) {
        toast('Apenas administradores podem excluir dados de clientes', 'warning')
        return
      }
      const account = activeAccount.value
      if (!account) return
      const { removeContactFromAccount } = await import('./lib/remote.js')
      const updated = removeContactFromAccount(account, contactId)
      state.accounts = state.accounts.map((a) => (a.id === account.id ? updated : a))

      if (supabase && state.auth.session) {
        await supabase.from('messages').delete().eq('organization_id', account.id).eq('contact_id', contactId)
        await supabase.from('organizations').upsert({
          id: account.id,
          name: account.name,
          slug: account.id,
          niche: account.niche,
          brand_color: account.brand,
          data: updated,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' })
      }
      if (state.selectedContactId === contactId) state.selectedContactId = null
      toast('Dados do contato excluídos (LGPD)', 'warning')
    },

    makeCalendarLink(cardData = {}) {
      const title = cardData.title || 'Consulta agendada'
      const description = cardData.description || `${activeAccount.value?.name || ''} - ${activeAccount.value?.settings?.assistant || ''}`
      return googleCalendarUrl({
        title,
        description,
        start: cardData.start || '',
        end: cardData.end || '',
      })
    },

    async sendCalendarLink(cardData = {}, phone = '') {
      const number = String(phone || '').replace(/\D/g, '')
      if (!number) {
        toast('Este card não tem telefone cadastrado', 'warning')
        return { ok: false }
      }
      if (!isWhatsAppConfigured()) {
        toast('WhatsApp não configurado', 'warning')
        return { ok: false }
      }
      const link = useStore().makeCalendarLink(cardData)
      const text = `Olá, ${cardData.name || ''}! Confirme seu agendamento por aqui: ${link}`
      const result = await sendText(number, text)
      toast(result.ok ? 'Link de agendamento enviado' : 'Falha ao enviar link', result.ok ? 'success' : 'warning')
      return result
    },

    makeReviewLink() {
      const account = activeAccount.value
      const placeId = account?.google?.placeId
      if (placeId) return reviewWriteUrl(placeId)
      return googleReviewUrl(account?.google?.url || '', account?.name || '')
    },

    openGoogleAuth() {
      const result = googleAuthStartUrl(state.activeAccountId)
      if (!result.ok) {
        toast(result.error || 'Bridge não configurado', 'warning')
        return result
      }
      window.location.href = result.url
      return result
    },

    async refreshGoogleStatus() {
      state.google.loading = true
      const result = await getGoogleStatus(state.activeAccountId)
      state.google.connected = Boolean(result.connected)
      state.google.email = result.email || ''
      state.google.scope = result.scope || ''
      state.google.error = result.ok ? null : (result.error || 'Falha ao consultar o Google')
      state.google.loading = false
      return result
    },

    async disconnectGoogle() {
      const result = await disconnectGoogle(state.activeAccountId)
      if (!result.ok) {
        toast(result.error || 'Falha ao desconectar', 'warning')
        return result
      }
      state.google = { ...state.google, connected: false, email: '', scope: '', locations: [], reviews: [], reviewStats: { average: 0, count: 0 } }
      toast('Conta Google desconectada')
      return result
    },

    async loadGoogleLocations() {
      if (!state.google.connected) return { ok: false, locations: [] }
      const result = await listBusinessLocations(state.activeAccountId)
      if (result.ok) state.google.locations = result.locations
      else toast(result.error || 'Não foi possível carregar os locais do Google', 'warning')
      return result
    },

    selectGoogleLocation(location) {
      if (!location) return
      const account = activeAccount.value
      if (!account) return
      account.google = account.google || {}
      account.google.locationName = location.reviewLocation || location.name || ''
      account.google.locationTitle = location.title || ''
      account.google.placeId = location.placeId || ''
      toast(`Local selecionado: ${location.title || 'Google'}`, 'success')
    },

    async loadGoogleReviews() {
      const account = activeAccount.value
      const locationName = account?.google?.locationName
      if (!state.google.connected || !locationName) {
        state.google.reviews = []
        state.google.reviewStats = { average: 0, count: 0 }
        return { ok: false, reviews: [] }
      }
      const result = await listBusinessReviews(state.activeAccountId, locationName)
      if (result.ok) {
        state.google.reviews = result.reviews.map(formatReview)
        state.google.reviewStats = {
          average: Number(result.averageRating) || 0,
          count: Number(result.totalReviewCount) || result.reviews.length,
        }
      } else {
        toast(result.error || 'Não foi possível carregar as avaliações', 'warning')
      }
      return result
    },

    async replyGoogleReview(reviewId, comment) {
      const account = activeAccount.value
      const locationName = account?.google?.locationName
      if (!reviewId || !comment?.trim() || !locationName) {
        toast('Informe a resposta da avaliação', 'warning')
        return { ok: false }
      }
      const result = await replyBusinessReview(state.activeAccountId, {
        location: locationName,
        reviewId,
        comment: comment.trim(),
      })
      if (result.ok) {
        toast('Resposta publicada no Google', 'success')
        await useStore().loadGoogleReviews()
      } else {
        toast(result.error || 'Falha ao responder avaliação', 'warning')
      }
      return result
    },

    async createCalendarEvent(cardData = {}) {
      if (!state.google.connected) {
        toast('Conecte sua conta Google em Configurações → Google', 'warning')
        return null
      }
      const event = calendarEventFromCard(cardData, {
        start: cardData.start || '',
        end: cardData.end || '',
      })
      const result = await createGoogleCalendarEvent(state.activeAccountId, event)
      if (!result.ok) {
        toast(result.error || 'Falha ao criar evento no Google Agenda', 'warning')
        return null
      }
      toast('Evento criado no Google Agenda', 'success')
      return result.event
    },

    async sendReviewLink(phone = '') {
      const link = useStore().makeReviewLink()
      const number = String(phone || '').replace(/\D/g, '')
      if (!number) {
        toast('Informe o telefone do cliente', 'warning')
        return
      }
      const text = `Olá! Se você gostou do nosso atendimento, deixe uma avaliação: ${link}`
      if (isWhatsAppConfigured()) {
        const result = await sendText(number, text)
        toast(result.ok ? 'Link de avaliação enviado' : 'Falha ao enviar link', result.ok ? 'success' : 'warning')
      } else {
        toast('WhatsApp não configurado. Link copiado para referência.', 'warning')
      }
      return link
    },

    makePixCode({ key = '', amount = 0, description = '' } = {}) {
      const account = activeAccount.value
      return pixPayload({
        key: key || account?.settings?.pixKey || '',
        amount,
        name: account?.name || '',
        city: 'Dourados',
      })
    },

    async loadEmailCampaigns() {
      if (!supabase || !state.auth.session || !state.activeAccountId) {
        state.emailCampaigns = []
        return
      }
      const { data } = await supabase
        .from('email_campaigns')
        .select('id, subject, body, recipients, status, created_at')
        .eq('organization_id', state.activeAccountId)
        .order('created_at', { ascending: false })
        .limit(50)
      state.emailCampaigns = data || []
    },

    async loadPayments() {
      if (!supabase || !state.auth.session || !state.activeAccountId) {
        state.payments = []
        return
      }
      try {
        const { data } = await supabase
          .from('payment_requests')
          .select('id, description, amount, pix_key, status, created_at')
          .eq('organization_id', state.activeAccountId)
          .order('created_at', { ascending: false })
          .limit(50)
        state.payments = data || []
      } catch (error) {
        console.error('Erro ao carregar cobranças:', error)
      }
    },

    async loadScheduledMessages() {
      if (!supabase || !state.auth.session || !state.activeAccountId) {
        state.scheduledMessages = []
        return
      }
      try {
        const { data } = await supabase
          .from('scheduled_messages')
          .select('id, contact_id, body, send_at, status')
          .eq('organization_id', state.activeAccountId)
          .eq('status', 'pending')
          .order('send_at')
          .limit(50)
        state.scheduledMessages = data || []
      } catch (error) {
        console.error('Erro ao carregar agendamentos:', error)
      }
    },

    async scheduleMessage({ contactId, body, sendAt } = {}) {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      const text = String(body || '').trim()
      const when = sendAt ? new Date(sendAt) : null
      if (!contactId || !text || !when || Number.isNaN(when.getTime())) {
        toast('Preencha a mensagem e um horário válido', 'warning')
        return
      }
      const { error } = await supabase.from('scheduled_messages').insert({
        organization_id: state.activeAccountId,
        contact_id: contactId,
        body: text,
        send_at: when.toISOString(),
      })
      if (error) {
        toast(`Erro ao agendar: ${error.message}`, 'warning')
        return
      }
      await useStore().loadScheduledMessages()
      toast('Mensagem agendada com sucesso', 'success')
    },

    async cancelScheduledMessage(id) {
      if (!supabase || !state.auth.session || !id) return
      const { error } = await supabase.from('scheduled_messages').update({ status: 'canceled' }).eq('id', id)
      if (error) {
        toast('Erro ao cancelar agendamento', 'warning')
        return
      }
      await useStore().loadScheduledMessages()
      toast('Agendamento cancelado')
    },

    async createPaymentRequest({ description = '', amount = 0, key = '', phone = '' } = {}) {
      if (!supabase || !state.auth.session) return
      const brCode = useStore().makePixCode({ key, amount, description })
      if (!brCode) {
        toast('Informe uma chave Pix válida', 'warning')
        return
      }
      const { error } = await supabase.from('payment_requests').insert({
        organization_id: state.activeAccountId,
        description: description || 'Cobrança',
        amount,
        pix_key: key || activeAccount.value?.settings?.pixKey || '',
        br_code: brCode,
      })
      if (error) {
        toast(`Erro ao salvar cobrança: ${error.message}`, 'warning')
        return
      }
      if (phone && isWhatsAppConfigured()) {
        const text = `Olá! Segue o código Pix (copia e cola) para pagamento de ${description}: ${brCode}`
        await sendText(phone, text)
      }
      await useStore().loadPayments()
      toast('Cobrança Pix criada com sucesso', 'success')
      return brCode
    },

    async sendEmailCampaign({ to = [], subject = '', body = '' } = {}) {
      const payload = emailCampaignPayload({ to, subject, body })
      if (!payload) {
        toast('Informe pelo menos um destinatário', 'warning')
        return
      }
      if (!supabase || !state.auth.session) return
      const { error } = await supabase.from('email_campaigns').insert({
        organization_id: state.activeAccountId,
        subject,
        body,
        recipients: to,
      })
      if (error) {
        toast(`Erro ao salvar campanha: ${error.message}`, 'warning')
        return
      }
      await useStore().loadEmailCampaigns()
      toast('Campanha de e-mail registrada. Envio real requer provider configurado.', 'ai')
      return payload
    },

    reportMetrics() {
      const messages = state.remoteMessages || []
      const funnel = activeAccount.value?.funnel || []
      const byDay = messagesByDay(messages)
      const byRole = messagesByRole(messages)
      const stages = funnelConversion(funnel)
      return {
        messagesByDay: byDay,
        messagesByRole: byRole,
        avgResponseMinutes: averageResponseMinutes(messages),
        funnelStages: stages,
        revenueEstimate: revenueEstimate(funnel),
        totalCards: stages.reduce((n, s) => n + s.count, 0),
        totalMessages: byRole.total,
      }
    },

    async loadTemplates() {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      const { data } = await supabase
        .from('message_templates')
        .select('id, name, text')
        .eq('organization_id', state.activeAccountId)
        .order('name')
      state.templates = data || []
    },

    async addTemplate(name, text) {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      if (!name?.trim() || !text?.trim()) {
        toast('Informe nome e texto do modelo', 'warning')
        return
      }
      const result = await insertTemplate(supabase, {
        organization_id: state.activeAccountId,
        name: name.trim(),
        text: text.trim(),
      })
      if (result.error) {
        toast(`Erro ao salvar modelo: ${result.error}`, 'warning')
        return
      }
      await useStore().loadTemplates()
      toast('Modelo salvo com sucesso', 'success')
    },

    filledTemplate(template, variables) {
      return fillTemplate(template, variables)
    },

    async loadQuickReplies() {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      const { data } = await supabase
        .from('quick_replies')
        .select('id, shortcut, text')
        .eq('organization_id', state.activeAccountId)
        .order('shortcut')
      state.quickReplies = data || []
    },

    async addQuickReply(shortcut, text) {
      if (!supabase || !state.auth.session || !state.activeAccountId) return
      if (!shortcut?.trim() || !text?.trim()) {
        toast('Informe atalho e texto da resposta rápida', 'warning')
        return
      }
      const { error } = await supabase.from('quick_replies').insert({
        organization_id: state.activeAccountId,
        shortcut: shortcut.trim(),
        text: text.trim(),
      })
      if (error) {
        toast(`Erro ao salvar resposta rápida: ${error.message}`, 'warning')
        return
      }
      await useStore().loadQuickReplies()
      toast('Resposta rápida salva', 'success')
    },

    async removeQuickReply(id) {
      if (!supabase || !state.auth.session || !id) return
      const { error } = await supabase.from('quick_replies').delete().eq('id', id)
      if (error) {
        toast('Erro ao remover resposta rápida', 'warning')
        return
      }
      await useStore().loadQuickReplies()
      toast('Resposta rápida removida')
    },

    async loadCampaigns() {
      if (!state.activeAccountId) return
      state.campaigns.loading = true
      const result = await getBridgeCampaigns(state.activeAccountId)
      if (result.ok) state.campaigns.list = result.campaigns
      else state.campaigns.error = result.error || 'Falha ao carregar campanhas'
      state.campaigns.loading = false
      return result
    },

    async createCampaign(payload = {}) {
      if (!state.activeAccountId) {
        toast('Selecione uma subconta', 'warning')
        return { ok: false }
      }
      const result = await createBridgeCampaign({
        ...payload,
        organization_id: state.activeAccountId,
      })
      if (result.ok) {
        toast('Campanha criada', 'success')
        await useStore().loadCampaigns()
      } else {
        toast(result.error || 'Falha ao criar campanha', 'warning')
      }
      return result
    },

    async updateCampaign(id, patch = {}) {
      const result = await updateBridgeCampaign(id, patch)
      if (result.ok) {
        toast('Campanha atualizada', 'success')
        await useStore().loadCampaigns()
      } else {
        toast(result.error || 'Falha ao atualizar campanha', 'warning')
      }
      return result
    },

    async pauseCampaign(id) {
      const result = await pauseBridgeCampaign(id)
      if (result.ok) {
        toast('Campanha pausada')
        await useStore().loadCampaigns()
      } else {
        toast(result.error || 'Falha ao pausar campanha', 'warning')
      }
      return result
    },

    async resumeCampaign(id) {
      const result = await resumeBridgeCampaign(id)
      if (result.ok) {
        toast('Campanha ativada')
        await useStore().loadCampaigns()
      } else {
        toast(result.error || 'Falha ao ativar campanha', 'warning')
      }
      return result
    },

    async cancelCampaign(id) {
      const result = await cancelBridgeCampaign(id)
      if (result.ok) {
        toast('Campanha cancelada')
        await useStore().loadCampaigns()
      } else {
        toast(result.error || 'Falha ao cancelar campanha', 'warning')
      }
      return result
    },

    async loadCampaignContacts(campaignId) {
      const result = await getBridgeCampaignContacts(campaignId)
      if (result.ok) state.campaigns.contacts = result.contacts
      else state.campaigns.error = result.error || 'Falha ao carregar contatos'
      return result
    },

    async loadCampaignLogs(campaignId) {
      const result = await getBridgeCampaignLogs(campaignId)
      if (result.ok) {
        state.campaigns.logs = result.logs
        state.campaigns.summary = result.summary
      } else {
        state.campaigns.error = result.error || 'Falha ao carregar relatório'
      }
      return result
    },

    backendStatus: computed(() => ({
      supabase: isSupabaseConfigured,
      ai: isAIConfigured(),
      whatsapp: isWhatsAppConfigured(),
      campaigns: isCampaignsConfigured(),
      aiProvider: state.integrations.ai.provider,
      aiModel: state.integrations.ai.model,
      whatsappProvider: state.integrations.whatsapp.provider,
      bridge: Boolean(state.integrations.whatsapp.bridgeUrl),
    })),
  }
}
