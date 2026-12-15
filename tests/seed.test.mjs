import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NICHE_TEMPLATES } from '../src/data/seed.js'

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
