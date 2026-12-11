import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NICHE_TEMPLATES, createSeedAccounts } from '../src/data/seed.js'

test('template marketing existe com todos os campos usados pelas views', () => {
  const t = NICHE_TEMPLATES.marketing
  assert.ok(t, 'template marketing ausente')
  for (const key of ['label', 'services', 'campaigns', 'fieldLabel', 'fieldOptions',
    'interestOptions', 'urgencyOptions', 'summaries', 'aiOpeners', 'contactOpeners',
    'aiReplies', 'insightHeadline', 'insightBullets', 'aiMessage', 'knowledge',
    'assistant', 'tone']) {
    assert.ok(t[key] !== undefined, `campo ausente: ${key}`)
  }
})

test('conta linuxis existe no seed com identidade marketing', () => {
  const accounts = createSeedAccounts()
  const lx = accounts.find((a) => a.id === 'linuxis')
  assert.ok(lx, 'conta linuxis ausente')
  assert.equal(lx.settings.template, 'marketing')
  assert.equal(lx.niche, 'Marketing Digital')
  assert.equal(lx.short, 'LX')
  assert.equal(lx.brand, '#7C3AED')
  assert.equal(lx.settings.assistant, 'Linus')
  assert.ok(Array.isArray(lx.contacts) && lx.contacts.length > 0, 'sem contatos demo')
  assert.ok(Array.isArray(lx.funnel) && lx.funnel.length === 4, 'funil deve ter 4 etapas')
})

test('KPI de agendamentos da linuxis vira Propostas fechadas', () => {
  const lx = createSeedAccounts().find((a) => a.id === 'linuxis')
  const appts = lx.kpis.find((k) => k.key === 'appts')
  assert.equal(appts.label, 'Propostas fechadas')
})
