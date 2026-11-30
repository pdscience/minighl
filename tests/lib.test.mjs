import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizePhone, isWhatsAppConfigured } from '../src/lib/whatsapp.js'
import { maskSecret, getIntegrations, getIntegrationSnapshot } from '../src/lib/config.js'
import { modelFor } from '../src/lib/ai.js'

test('normalizePhone adiciona o código do Brasil e remove formatação', () => {
  assert.equal(normalizePhone('(67) 99981-2204'), '5567999812204')
})

test('maskSecret esconde o meio de chaves longas', () => {
  assert.equal(maskSecret('abcdefghijk'), 'abcd••••hijk')
})

test('modelFor preserva modelo customizado', () => {
  assert.equal(modelFor({ provider: 'deepseek', model: 'meu-modelo' }), 'meu-modelo')
})

test('isWhatsAppConfigured é false sem URL, chave e instância', () => {
  assert.equal(isWhatsAppConfigured(), false)
})

test('getIntegrationSnapshot retorna cópia profunda', () => {
  const snapshot = getIntegrationSnapshot()
  snapshot.whatsapp.apiKey = 'alterado'
  assert.notEqual(getIntegrations().whatsapp.apiKey, 'alterado')
})
