export function calculateOrgMetrics(account = {}) {
  const contacts = Array.isArray(account.contacts) ? account.contacts : []
  const messages = Array.isArray(account.messages) ? account.messages : []
  const campaignRuns = Array.isArray(account.campaign_runs) ? account.campaign_runs : []
  const auditLog = Array.isArray(account.audit_log) ? account.audit_log : []

  const totalContacts = contacts.length
  const totalMessages = messages.length
  const totalCampaigns = campaignRuns.length

  const aiReplies = messages.filter((m) => m.author_role === 'ai').length
  const humanMessages = messages.filter((m) => m.author_role === 'human').length
  const aiMessages = messages.filter((m) => m.author_role === 'ai').length
  const totalSent = campaignRuns.reduce((sum, c) => sum + (c.sent || 0), 0)
  const totalReplies = campaignRuns.reduce((sum, c) => sum + (c.replies || 0), 0)

  return {
    totalContacts,
    totalMessages,
    totalCampaigns,
    aiReplies,
    humanMessages,
    aiMessages,
    totalSent,
    totalReplies,
  }
}

export function funnelConversion(funnel = []) {
  if (!Array.isArray(funnel) || funnel.length === 0) return []

  const firstStage = funnel[0]
  const firstTotal = firstStage.cards ? firstStage.cards.length : 0

  return funnel.map((stage) => {
    const count = stage.cards ? stage.cards.length : 0
    const rate = firstTotal > 0 ? Math.round((count / firstTotal) * 100) : 0

    return {
      id: stage.id,
      title: stage.title,
      stage: stage.title,
      hint: stage.hint || '',
      count,
      rate,
    }
  })
}

export function filterAuditLog(log = [], { organizationId, action } = {}) {
  const entries = Array.isArray(log) ? log : []
  return entries.filter((entry) => {
    if (organizationId && entry.organization_id !== organizationId) return false
    if (action && entry.action !== action) return false
    return true
  })
}

export function getRoleBadgeColor(role) {
  const colors = {
    admin: 'bg-emerald-50 text-emerald-700',
    gerente: 'bg-indigo-50 text-indigo-700',
    atendente: 'bg-slate-100 text-slate-600',
  }
  return colors[role] || 'bg-slate-100 text-slate-600'
}

export function formatRelativeTime(dateString) {
  if (!dateString) return 'desconhecido'

  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now - date
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  const diffMonths = Math.floor(diffDays / 30)

  if (diffSeconds < 60) return 'agora'
  if (diffMinutes < 60) return `${diffMinutes} min atrás`
  if (diffHours < 24) return `${diffHours}h atrás`
  if (diffDays < 30) return `${diffDays} dias atrás`
  if (diffMonths < 12) return `${diffMonths} meses atrás`

  const diffYears = Math.floor(diffMonths / 12)
  return `${diffYears} ano${diffYears > 1 ? 's' : ''} atrás`
}

export function aggregateGlobalMetrics(organizations = []) {
  const orgs = Array.isArray(organizations) ? organizations : []

  const totals = orgs.reduce(
    (acc, org) => {
      const data = org.data || {}
      const accounts = Array.isArray(data.contacts) ? data.contacts.length : 0
      const messages = Array.isArray(data.messages) ? data.messages.length : 0
      const campaigns = Array.isArray(data.campaign_runs) ? data.campaigns.length : 0

      return {
        totalContacts: acc.totalContacts + accounts,
        totalMessages: acc.totalMessages + messages,
        totalCampaigns: acc.totalCampaigns + campaigns,
        totalReplies: acc.totalReplies + (data.replies || 0),
        totalSent: acc.totalSent + (data.sent || 0),
      }
    },
    {
      totalContacts: 0,
      totalMessages: 0,
      totalCampaigns: 0,
      totalReplies: 0,
      totalSent: 0,
    }
  )

  return {
    totalOrganizations: orgs.length,
    totalContacts: totals.totalContacts,
    totalMessages: totals.totalMessages,
    totalCampaigns: totals.totalCampaigns,
    totalReplies: totals.totalReplies,
    totalSent: totals.totalSent,
  }
}

export function checkPermission(userRole, action) {
  const roleHierarchy = {
    atendente: ['read_contacts', 'send_message', 'read_own_contacts'],
    atendente_humano: ['read_contacts', 'send_message', 'read_own_contacts', 'take_over_conversation'],
    gerente: ['read_contacts', 'send_message', 'read_own_contacts', 'take_over_conversation', 'view_reports', 'view_analytics', 'manage_templates'],
    admin: ['read_contacts', 'send_message', 'read_own_contacts', 'take_over_conversation', 'view_reports', 'view_analytics', 'manage_templates', 'manage_users', 'manage_organizations', 'view_audit_log', 'manage_integrations', 'view_system_settings', 'delete_contacts'],
  }

  const allowedRoles = roleHierarchy[userRole] || []
  return allowedRoles.includes(action)
}
