import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateOrgMetrics,
  aggregateGlobalMetrics,
  funnelConversion,
  filterAuditLog,
  formatRelativeTime,
  getRoleBadgeColor,
  checkPermission,
} from '../src/lib/admin.js'

// ============================================================================
// Testes para calculateOrgMetrics
// ============================================================================

test('calculateOrgMetrics retorna métricas vazias quando não há dados', () => {
  const result = calculateOrgMetrics({
    id: 'org1',
    name: 'Org Teste',
    contacts: [],
    messages: [],
    campaign_runs: [],
    audit_log: [],
  })

  assert.equal(result.totalContacts, 0)
  assert.equal(result.totalMessages, 0)
  assert.equal(result.totalCampaigns, 0)
  assert.equal(result.aiReplies, 0)
  assert.equal(result.humanMessages, 0)
  assert.equal(result.aiMessages, 0)
})

test('calculateOrgMetrics calcula métricas corretamente', () => {
  const account = {
    id: 'org1',
    name: 'Org Teste',
    contacts: [
      { id: 'c1', name: 'Ana' },
      { id: 'c2', name: 'Bruno' },
    ],
    messages: [
      { id: 'm1', author_role: 'contact', body: 'Oi' },
      { id: 'm2', author_role: 'ai', body: 'Olá!' },
      { id: 'm3', author_role: 'human', body: 'Tudo bem?' },
      { id: 'm4', author_role: 'ai', body: 'Tudo bem!' },
    ],
    campaign_runs: [
      { id: 'c1', total: 10, sent: 8, replies: 2 },
      { id: 'c2', total: 5, sent: 5, replies: 1 },
    ],
    audit_log: [],
  }

  const result = calculateOrgMetrics(account)

  assert.equal(result.totalContacts, 2)
  assert.equal(result.totalMessages, 4)
  assert.equal(result.totalCampaigns, 2)
  assert.equal(result.aiReplies, 2)
  assert.equal(result.humanMessages, 1)
  assert.equal(result.aiMessages, 2)
  assert.equal(result.totalSent, 13)
  assert.equal(result.totalReplies, 3)
})

test('funnelConversion calcula taxas corretamente', () => {
  const stages = [
    { id: 's0', title: 'Novo Lead', cards: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }] },
    { id: 's1', title: 'Qualificado', cards: [{ id: 'c1' }, { id: 'c2' }] },
    { id: 's2', title: 'Agendado', cards: [{ id: 'c1' }] },
    { id: 's3', title: 'Concluído', cards: [{ id: 'c1' }] },
  ]

  const result = funnelConversion(stages)

  assert.equal(result.length, 4)
  assert.equal(result[0].stage, 'Novo Lead')
  assert.equal(result[0].count, 3)
  assert.equal(result[0].rate, 100)

  assert.equal(result[1].stage, 'Qualificado')
  assert.equal(result[1].count, 2)
  assert.equal(result[1].rate, 67) // 2/3 = 66.67, arredondado para 67

  assert.equal(result[2].stage, 'Agendado')
  assert.equal(result[2].count, 1)
  assert.equal(result[2].rate, 33) // 1/3 = 33.33, arredondado para 33

  assert.equal(result[3].stage, 'Concluído')
  assert.equal(result[3].count, 1)
  assert.equal(result[3].rate, 33)
})

test('funnelConversion retorna array vazio para funil vazio', () => {
  const result = funnelConversion([])
  assert.deepEqual(result, [])
})

test('formatRelativeTime formata tempos corretamente', () => {
  const now = new Date()
  const oneMinuteAgo = new Date(now.getTime() - 30000).toISOString()
  const fiveMinutesAgo = new Date(now.getTime() - 300000).toISOString()
  const twoHoursAgo = new Date(now.getTime() - 7200000).toISOString()
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000).toISOString()
  const twoMonthsAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString()

  assert.equal(formatRelativeTime(oneMinuteAgo), 'agora')
  assert.equal(formatRelativeTime(fiveMinutesAgo), '5 min atrás')
  assert.equal(formatRelativeTime(twoHoursAgo), '2h atrás')
  assert.equal(formatRelativeTime(threeDaysAgo), '3 dias atrás')
  assert.equal(formatRelativeTime(fifteenDaysAgo), '15 dias atrás')
  assert.equal(formatRelativeTime(twoMonthsAgo), '2 meses atrás')
})

test('checkPermission permite admin em tudo', () => {
  assert.equal(checkPermission('admin', 'manage_users'), true)
  assert.equal(checkPermission('admin', 'delete_contacts'), true)
  assert.equal(checkPermission('admin', 'view_reports'), true)
})

test('checkPermission nega atendente para funções de admin', () => {
  assert.equal(checkPermission('atendente', 'manage_users'), false)
  assert.equal(checkPermission('atendente', 'delete_contacts'), false)
  assert.equal(checkPermission('atendente', 'view_reports'), false)
})

test('checkPermission permite atendente para ações próprias', () => {
  assert.equal(checkPermission('atendente', 'send_message'), true)
  assert.equal(checkPermission('atendente', 'read_contacts'), true)
})
