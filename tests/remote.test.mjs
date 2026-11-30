import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeAccount, buildOrganizationRows } from '../src/lib/remote.js'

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
