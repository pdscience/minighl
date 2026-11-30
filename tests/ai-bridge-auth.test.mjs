import { test } from 'node:test'
import assert from 'node:assert/strict'
import { updateIntegrations } from '../src/lib/config.js'
import { testAI } from '../src/lib/ai.js'

test('testAI envia o token do bridge no header Authorization', async () => {
  const originalFetch = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init })
    return { ok: true, text: async () => JSON.stringify({ ok: true, text: 'OK' }) }
  }
  try {
    updateIntegrations({ whatsapp: { bridgeUrl: 'http://b', bridgeToken: 'segredo' } })
    const result = await testAI()
    assert.equal(result.ok, true)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, 'http://b/ai/chat')
    assert.equal(calls[0].init.headers.Authorization, 'Bearer segredo')
  } finally {
    globalThis.fetch = originalFetch
  }
})
