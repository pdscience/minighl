import { test } from 'node:test'
import assert from 'node:assert/strict'
import { insertCampaignRun, insertMessage, insertAuditLog, ensureAccountData, fillTemplate, insertTemplate, buildMessagePayload } from '../src/lib/remote.js'

const payload = {
  organization_id: 'dourados',
  campaign: 'Retorno Limpeza 6 Meses',
  total: 15,
  sent: 15,
  replies: 7,
  booked: 2,
  status: 'done',
}

test('insertCampaignRun grava com sucesso', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: [{ id: 'x' }], error: null }),
    }),
  }
  const result = await insertCampaignRun(client, payload)
  assert.equal(result.ok, true)
  assert.equal(result.error, null)
})

test('insertCampaignRun devolve erro quando o banco rejeita', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: null, error: { message: 'Falha RLS' } }),
    }),
  }
  const result = await insertCampaignRun(client, payload)
  assert.equal(result.ok, false)
  assert.equal(result.error, 'Falha RLS')
})

test('insertMessage grava com sucesso', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: [{ id: 'x' }], error: null }),
    }),
  }
  const result = await insertMessage(client, {
    organization_id: 'dourados',
    contact_id: 'ct1',
    author_role: 'human',
    body: 'Oi, tudo bem?',
  })
  assert.equal(result.ok, true)
  assert.equal(result.error, null)
})

test('insertMessage devolve erro quando o banco rejeita', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: null, error: { message: 'Falha RLS' } }),
    }),
  }
  const result = await insertMessage(client, {
    organization_id: 'dourados',
    contact_id: 'ct1',
    author_role: 'human',
    body: 'Oi, tudo bem?',
  })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'Falha RLS')
})

test('insertAuditLog grava com sucesso', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: [{ id: 'x' }], error: null }),
    }),
  }
  const result = await insertAuditLog(client, {
    organization_id: 'dourados',
    user_id: 'user-1',
    action: 'funnel.completed',
    payload: { card: 'Card X', stage: 'Concluído' },
  })
  assert.equal(result.ok, true)
  assert.equal(result.error, null)
})

test('insertAuditLog devolve erro quando o banco rejeita', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: null, error: { message: 'Falha RLS' } }),
    }),
  }
  const result = await insertAuditLog(client, {
    organization_id: 'dourados',
    user_id: 'user-1',
    action: 'funnel.completed',
    payload: { card: 'Card X', stage: 'Concluído' },
  })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'Falha RLS')
})

test('ensureAccountData preenche campos faltantes com valores default', () => {
  const account = { id: 'test-1', name: 'Teste' }
  const result = ensureAccountData(account)

  assert.equal(result.data.settings.assistant, 'Assistente')
  assert.equal(result.data.settings.tone, 'Profissional, empático e direto')
  assert.equal(result.data.settings.brand, '#0D9488')
  assert.equal(result.data.settings.template, 'odontologia')
  assert.equal(result.data.niche, 'Odontologia')
  assert.equal(result.data.aiEnabled, true)
  assert.equal(Array.isArray(result.data.kpis), true)
  assert.equal(result.data.kpis.length, 4)
  assert.equal(Array.isArray(result.data.contacts), true)
  assert.equal(result.data.contacts.length, 0)
  assert.equal(Array.isArray(result.data.opportunities), true)
  assert.equal(result.data.opportunities.length, 0)
  assert.equal(Array.isArray(result.data.funnel), true)
  assert.equal(result.data.funnel.length, 4)
  assert.equal(Array.isArray(result.data.insights.bullets), true)
  assert.equal(result.data.insights.bullets.length, 3)
})

test('ensureAccountData não sobrescreve campos que já existem', () => {
  const account = {
    id: 'test-2',
    name: 'Minha Clínica',
    data: {
      settings: { assistant: 'Minha Assistente', tone: 'Direto', brand: '#FF0000', template: 'clinica' },
      niche: 'Clínica Médica',
      aiEnabled: false,
      kpis: [{ key: 'test', label: 'Teste', value: '100', sub: 'Sub', icon: 'Bot', trend: '+10%' }],
      contacts: [{ id: 'c1', name: 'João', phone: '11999999999', status: 'ai' }],
    },
  }
  const result = ensureAccountData(account)

  assert.equal(result.data.settings.assistant, 'Minha Assistente')
  assert.equal(result.data.settings.tone, 'Direto')
  assert.equal(result.data.settings.brand, '#FF0000')
  assert.equal(result.data.settings.template, 'clinica')
  assert.equal(result.data.niche, 'Clínica Médica')
  assert.equal(result.data.aiEnabled, false)
  assert.equal(result.data.kpis.length, 1)
  assert.equal(result.data.kpis[0].key, 'test')
  assert.equal(result.data.contacts.length, 1)
  assert.equal(result.data.contacts[0].name, 'João')
})

test('ensureAccountData retorna um novo objeto sem mutar o original', () => {
  const original = { id: 'test-3', name: 'Original', data: {} }
  const result = ensureAccountData(original)

  assert.notEqual(result, original)
  assert.notEqual(result.data, original.data)
  assert.equal(Object.keys(original.data).length, 0)
  assert.equal(result.data.settings.assistant, 'Assistente')
})

test('ensureAccountData funciona com account sem data', () => {
  const account = { id: 'test-4', name: 'Sem Data' }
  const result = ensureAccountData(account)

  assert.equal(result.data.settings.assistant, 'Assistente')
  assert.equal(result.data.settings.tone, 'Profissional, empático e direto')
  assert.equal(Array.isArray(result.data.kpis), true)
  assert.equal(result.data.kpis.length, 4)
})

test('ensureAccountData funciona com account totalmente vazio', () => {
  const account = {}
  const result = ensureAccountData(account)

  assert.equal(result.id, undefined)
  assert.equal(result.name, undefined)
  assert.equal(result.data.settings.assistant, 'Assistente')
  assert.equal(Array.isArray(result.data.kpis), true)
})

test('fillTemplate substitui variáveis pelo nome', () => {
  const result = fillTemplate('Olá, {nome}! Tudo bem?', { nome: 'odisney' })
  assert.equal(result, 'Olá, odisney! Tudo bem?')
})

test('fillTemplate substitui múltiplas variáveis', () => {
  const result = fillTemplate('Oi {nome}, seu horário é {horario}.', { nome: 'Ana', horario: '9h' })
  assert.equal(result, 'Oi Ana, seu horário é 9h.')
})

test('fillTemplate mantém variáveis desconhecidas', () => {
  const result = fillTemplate('Oi {nome}, {desconhecido}.', { nome: 'Ana' })
  assert.equal(result, 'Oi Ana, {desconhecido}.')
})

test('fillTemplate lida com texto sem variáveis', () => {
  assert.equal(fillTemplate('Olá!', {}), 'Olá!')
})

test('insertTemplate grava template com sucesso', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: [{ id: 'x' }], error: null }),
    }),
  }
  const result = await insertTemplate(client, {
    organization_id: 'dourados',
    name: 'Saudação',
    text: 'Olá, {nome}!',
  })
  assert.equal(result.ok, true)
  assert.equal(result.error, null)
})

test('insertTemplate devolve erro quando o banco rejeita', async () => {
  const client = {
    from: () => ({
      insert: async () => ({ data: null, error: { message: 'Falha RLS' } }),
    }),
  }
  const result = await insertTemplate(client, {
    organization_id: 'dourados',
    name: 'Saudação',
    text: 'Olá, {nome}!',
  })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'Falha RLS')
})

test('buildMessagePayload monta payload de mensagem com organization_id', () => {
  const payload = buildMessagePayload('dourados', 'ct1', 'ai', 'Resposta da IA')
  assert.equal(payload.organization_id, 'dourados')
  assert.equal(payload.contact_id, 'ct1')
  assert.equal(payload.author_role, 'ai')
  assert.equal(payload.body, 'Resposta da IA')
})

test('buildMessagePayload rejeita organization_id vazio', () => {
  assert.equal(buildMessagePayload('', 'ct1', 'ai', 'texto'), null)
})

test('buildMessagePayload rejeita body vazio', () => {
  assert.equal(buildMessagePayload('dourados', 'ct1', 'ai', ''), null)
})

test('buildMessagePayload rejeita author_role inválido', () => {
  assert.equal(buildMessagePayload('dourados', 'ct1', 'invalido', 'texto'), null)
})
