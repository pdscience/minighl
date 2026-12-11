import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeAccount, buildOrganizationRows, mergeRemoteAccounts, removeContactFromAccount, resolveInboundPhone } from '../src/lib/remote.js'

const now = '2026-11-30T12:00:00.000Z'
const accounts = [
  { id: 'dourados', name: 'Dourados', niche: 'Odontologia', brand: '#0D9488', reactivation: { running: true, progress: 40 } },
  { id: 'vida', name: 'Vida', niche: 'Clínica', brand: '#2563EB', reactivation: { running: true } },
  { id: 'autocenter', name: 'Auto', niche: 'Oficina', brand: '#EA580C', reactivation: { running: true } },
]
const roles = { dourados: 'admin', vida: 'atendente' }

test('sanitizeAccount desliga o disparo sem alterar a conta original', () => {
  const clean = sanitizeAccount(accounts[0])
  assert.equal(clean.reactivation.running, false)
  assert.equal(accounts[0].reactivation.running, true)
  assert.notEqual(clean, accounts[0])
})

test('buildOrganizationRows só inclui organizações administradas pelo usuário', () => {
  const rows = buildOrganizationRows(accounts, roles, now)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, 'dourados')
  assert.equal(rows[0].slug, 'dourados')
  assert.equal(rows[0].brand_color, '#0D9488')
  assert.equal(rows[0].updated_at, now)
  assert.equal(rows[0].data.reactivation.running, false)
})

test('buildOrganizationRows retorna lista vazia sem admins', () => {
  assert.deepEqual(buildOrganizationRows(accounts, {}, now), [])
})

test('mergeRemoteAccounts mantém apenas organizações que existem no Supabase', () => {
  const remote = [{ id: 'dourados', name: 'Dourados Odontologia', data: { settings: { assistant: 'Assistente' }, contacts: [] } }]
  const result = mergeRemoteAccounts(accounts, remote, { dourados: 'admin' }, 'dourados')
  assert.equal(result.accounts.length, 1)
  assert.equal(result.accounts[0].id, 'dourados')
  assert.equal(result.accounts[0].name, 'Dourados Odontologia')
  assert.equal(result.accounts[0].settings.assistant, 'Assistente')
  assert.deepEqual(result.emptyIds, [])
})

test('mergeRemoteAccounts usa a conta local quando a linha remota está vazia', () => {
  const remote = [{ id: 'vida', name: 'Remoto', data: {} }]
  const result = mergeRemoteAccounts(accounts, remote, { vida: 'admin' }, 'vida')
  assert.equal(result.accounts.length, 1)
  assert.equal(result.accounts[0].name, 'Vida')
  assert.deepEqual(result.emptyIds, ['vida'])
})

test('mergeRemoteAccounts corrige activeAccountId quando a conta atual não existe no remoto', () => {
  const remote = [{ id: 'dourados', name: 'Dourados', data: { contacts: [] } }]
  const result = mergeRemoteAccounts(accounts, remote, { dourados: 'admin' }, 'autocenter')
  assert.equal(result.activeAccountId, 'dourados')
})

test('mergeRemoteAccounts preserva contas locais quando não há organizações remotas', () => {
  const result = mergeRemoteAccounts(accounts, [], {}, 'vida')
  assert.deepEqual(result.accounts, accounts)
  assert.equal(result.activeAccountId, 'vida')
  assert.deepEqual(result.emptyIds, [])
})

test('removeContactFromAccount remove contato sem mutar original', () => {
  const account = {
    id: 'dourados',
    contacts: [
      { id: 'c1', name: 'Ana' },
      { id: 'c2', name: 'odisney' },
    ],
  }
  const result = removeContactFromAccount(account, 'c2')
  assert.equal(result.contacts.length, 1)
  assert.equal(result.contacts[0].id, 'c1')
  assert.equal(account.contacts.length, 2)
})

test('removeContactFromAccount mantém conta quando id não existe', () => {
  const account = { id: 'dourados', contacts: [{ id: 'c1' }] }
  const result = removeContactFromAccount(account, 'inexistente')
  assert.equal(result.contacts.length, 1)
})

test('resolveInboundPhone atualiza contato existente de dígitos para JID LID', () => {
  const result = resolveInboundPhone('247326195101710', '247326195101710@lid')
  assert.equal(result, '247326195101710@lid')
})

test('resolveInboundPhone preserva JID quando contato já tem JID', () => {
  const result = resolveInboundPhone('247326195101710@lid', '247326195101710@lid')
  assert.equal(result, '247326195101710@lid')
})

test('resolveInboundPhone usa o número entrante para contato novo', () => {
  const result = resolveInboundPhone('', '247326195101710@lid')
  assert.equal(result, '247326195101710@lid')
})

test('resolveInboundPhone mantém telefone comum quando sem JID', () => {
  const result = resolveInboundPhone('(67) 99981-2204', '(67) 99981-2204')
  assert.equal(result, '(67) 99981-2204')
})
