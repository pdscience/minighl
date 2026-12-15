export function sanitizeAccount(account) {
  const copy = JSON.parse(JSON.stringify(account))
  if (copy.reactivation) copy.reactivation.running = false
  return copy
}

export function mergeRemoteAccounts(localAccounts, remoteRows, orgRoles, activeAccountId) {
  const rows = Array.isArray(remoteRows) ? remoteRows : []
  const locals = Array.isArray(localAccounts) ? localAccounts : []
  if (!rows.length) {
    return { accounts: locals, activeAccountId, emptyIds: [] }
  }
  const byId = new Map(locals.map((account) => [account.id, account]))
  const roles = orgRoles || {}
  const restrictToMemberships = Object.keys(roles).length > 0
  const accounts = []
  const emptyIds = []
  for (const row of rows) {
    if (restrictToMemberships && !roles[row.id]) continue
    const remote = row.data && Object.keys(row.data).length ? row.data : null
    if (!remote) {
      const local = byId.get(row.id)
      if (local) {
        accounts.push(local)
      } else {
        // Empresa recém-cadastrada no Supabase (data vazio) e sem conta local:
        // cria a conta a partir da linha da organização em vez de descartá-la.
        const brand = row.brand_color || '#f99c00'
        accounts.push(ensureAccountData({
          id: row.id,
          name: row.name || row.id,
          niche: row.niche || 'Odontologia',
          brand,
          short: row.name ? row.name.split(' ').map((n) => n[0]).slice(0, 2).join('') : '',
          settings: {
            template: 'odontologia',
            assistant: 'Assistente',
            knowledge: '',
            tone: 'Profissional, empático e direto',
            brand,
          },
          contacts: [],
          funnel: [
            { id: 's0', title: 'Novo Lead (IA)', hint: 'Entrou pelo WhatsApp', cards: [] },
            { id: 's1', title: 'Qualificado (Secretária)', hint: 'Dados confirmados', cards: [] },
            { id: 's2', title: 'Agendado', hint: 'Horário reservado', cards: [] },
            { id: 's3', title: 'Concluído (Pós-Venda)', hint: 'Pós-atendimento', cards: [] },
          ],
          reactivation: {
            fileName: '', campaign: '', message: '',
            sent: 0, replies: 0, booked: 0, progress: 0, running: false,
          },
          google: {},
          insights: { headline: '', bullets: [] },
          opportunities: [],
          kpis: [],
        }))
      }
      emptyIds.push(row.id)
      continue
    }
    const normalized = ensureAccountData({ ...remote, id: row.id, name: row.name || remote.name })
    accounts.push(normalized)
  }
  const nextActiveId = accounts.some((account) => account.id === activeAccountId)
    ? activeAccountId
    : (accounts[0]?.id ?? activeAccountId)
  return { accounts, activeAccountId: nextActiveId, emptyIds }
}

export async function insertCampaignRun(client, payload) {
  const { data, error } = await client.from('campaign_runs').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export function buildMessagePayload(organizationId, contactId, authorRole, body) {
  const validRoles = ['contact', 'ai', 'human', 'system']
  const text = String(body || '').trim()
  if (!organizationId || !contactId || !text || !validRoles.includes(authorRole)) {
    return null
  }
  return {
    organization_id: organizationId,
    contact_id: contactId,
    author_role: authorRole,
    body: text,
  }
}

export async function insertMessage(client, payload) {
  const { data, error } = await client.from('messages').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export async function insertAuditLog(client, payload) {
  const { data, error } = await client.from('audit_log').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export async function insertTemplate(client, payload) {
  const { data, error } = await client.from('message_templates').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export function fillTemplate(text, variables = {}) {
  return String(text || '').replace(/\{(\w+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(variables, key) ? String(variables[key]) : match
  })
}

export function removeContactFromAccount(account, contactId) {
  const copy = { ...account }
  copy.contacts = (Array.isArray(account.contacts) ? account.contacts : [])
    .filter((contact) => contact.id !== contactId)
  return copy
}

// Resolve o telefone de um contato ao ingerir mensagem entrante.
// Se a mensagem traz um JID (@lid / @s.whatsapp.net) e o contato existente
// só tem dígitos (salvo antes do suporte a LID), atualiza para o JID —
// caso contrário o envio de resposta falha (Evolution rejeita LID só-dígitos).
export function resolveInboundPhone(existingPhone, inboundPhone) {
  const inbound = String(inboundPhone || '').trim()
  const existing = String(existingPhone || '').trim()
  if (inbound.includes('@') && !existing.includes('@')) return inbound
  return existing || inbound
}

export function ensureAccountData(account) {
  const copy = { ...account }

  const data = account.data || {}

  copy.data = {
    settings: {
      template: data.settings?.template || 'odontologia',
      knowledge: data.settings?.knowledge || '',
      assistant: data.settings?.assistant || 'Assistente',
      tone: data.settings?.tone || 'Profissional, empático e direto',
      brand: data.settings?.brand || '#f99c00',
      quickReplies: data.settings?.quickReplies ?? true,
      autoFallback: data.settings?.autoFallback ?? true,
    },
    niche: data.niche || 'Odontologia',
    brand: data.brand || '#f99c00',
    short: data.short || (account.name ? account.name.split(' ').map((n) => n[0]).slice(0, 2).join('') : ''),
    aiEnabled: data.aiEnabled ?? true,
    kpis: Array.isArray(data.kpis) ? data.kpis : [
      { key: 'leads', label: 'Leads atendidos pela IA', value: '0', sub: 'Sem atendimentos', icon: 'Bot', trend: '0%' },
      { key: 'appts', label: 'Agendamentos gerados', value: '0', sub: 'Sem agendamentos', icon: 'CalendarCheck', trend: '0%' },
      { key: 'react', label: 'Clientes reativados', value: '0', sub: 'Sem campanhas', icon: 'RefreshCw', trend: '0%' },
      { key: 'reviews', label: 'Novas avaliações Google', value: '0', sub: 'Sem avaliações', icon: 'Star', trend: '0%' },
    ],
    opportunities: Array.isArray(data.opportunities) ? data.opportunities : [],
    contacts: Array.isArray(data.contacts) ? data.contacts : [],
    funnel: Array.isArray(data.funnel) && data.funnel.length > 0 ? data.funnel : [
      { id: 's0', title: 'Novo Lead (IA)', hint: 'Entrou pelo WhatsApp', cards: [] },
      { id: 's1', title: 'Qualificado (Secretária)', hint: 'Dados confirmados', cards: [] },
      { id: 's2', title: 'Agendado', hint: 'Horário reservado', cards: [] },
      { id: 's3', title: 'Concluído (Pós-Venda)', hint: 'Pós-atendimento', cards: [] },
    ],
    insights: {
      headline: data.insights?.headline || 'Sem insights ainda.',
      bullets: Array.isArray(data.insights?.bullets) ? data.insights.bullets : [
        'Nenhum atendimento registrado ainda.',
        'Comece adicionando contatos ou aguarde mensagens do WhatsApp.',
        'A IA vai resumir automaticamente as conversas.',
      ],
    },
    reactivation: {
      fileName: data.reactivation?.fileName || '',
      campaign: data.reactivation?.campaign || '',
      message: data.reactivation?.message || '',
      sent: data.reactivation?.sent ?? 0,
      replies: data.reactivation?.replies ?? 0,
      booked: data.reactivation?.booked ?? 0,
      progress: data.reactivation?.progress ?? 0,
      running: data.reactivation?.running ?? false,
    },
    google: {
      url: data.google?.url || '',
      delay: data.google?.delay || '2h',
      protection: data.google?.protection ?? true,
      saved: data.google?.saved ?? false,
      locationName: data.google?.locationName || '',
      locationTitle: data.google?.locationTitle || '',
      placeId: data.google?.placeId || '',
    },
  }

  return copy
}

export function buildOrganizationRows(accounts, orgRoles, now) {
  const roles = orgRoles || {}
  const list = Array.isArray(accounts) ? accounts : []
  return list
    .filter((account) => roles[account.id] === 'admin')
    .map((account) => ({
      id: account.id,
      name: account.name,
      slug: account.id,
      niche: account.niche,
      brand_color: account.brand,
      data: sanitizeAccount(account),
      updated_at: now,
    }))
}

