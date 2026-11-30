import { test } from 'node:test'
import assert from 'node:assert/strict'
import { insertCampaignRun } from '../src/lib/remote.js'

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
