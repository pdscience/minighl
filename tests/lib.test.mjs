import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizePhone, isWhatsAppConfigured, phoneTarget } from '../src/lib/whatsapp.js'
import { maskSecret, getIntegrations, getIntegrationSnapshot, mergeSavedConfig } from '../src/lib/config.js'
import { modelFor } from '../src/lib/ai.js'

test('normalizePhone adiciona o código do Brasil e remove formatação', () => {
  assert.equal(normalizePhone('(67) 99981-2204'), '5567999812204')
})

test('phoneTarget preserva JID do WhatsApp LID (não vira só dígitos)', () => {
  assert.equal(phoneTarget('247326195101710@lid'), '247326195101710@lid')
})

test('phoneTarget preserva JID telefônico (@s.whatsapp.net)', () => {
  assert.equal(phoneTarget('556196911526@s.whatsapp.net'), '556196911526@s.whatsapp.net')
})

test('phoneTarget normaliza telefone comum (sem @)', () => {
  assert.equal(phoneTarget('(67) 99981-2204'), '5567999812204')
})

test('phoneTarget retorna vazio para entrada vazia', () => {
  assert.equal(phoneTarget(''), '')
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

test('mergeSavedConfig mantém token do env quando localStorage tem valor vazio', () => {
  const base = { whatsapp: { bridgeUrl: 'http://b', bridgeToken: 'env-token', apiKey: '' }, ai: { apiKey: '', model: '' } }
  const saved = { whatsapp: { bridgeToken: '', apiKey: 'saved-key' }, ai: { model: 'saved-model' } }
  const result = mergeSavedConfig(base, saved)
  assert.equal(result.whatsapp.bridgeToken, 'env-token')
  assert.equal(result.whatsapp.apiKey, 'saved-key')
  assert.equal(result.ai.model, 'saved-model')
})

test('mergeSavedConfig usa token salvo quando não é vazio', () => {
  const base = { whatsapp: { bridgeToken: 'env-token' }, ai: {} }
  const saved = { whatsapp: { bridgeToken: 'saved-token' }, ai: {} }
  const result = mergeSavedConfig(base, saved)
  assert.equal(result.whatsapp.bridgeToken, 'saved-token')
})
