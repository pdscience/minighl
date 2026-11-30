import { test } from 'node:test'
import assert from 'node:assert/strict'
import { restoreInbound, nextInbound } from '../src/lib/inbound.js'

test('restoreInbound começa vazio quando nada foi salvo', () => {
  assert.deepEqual(restoreInbound(), { seen: [], lastTs: 0 })
})

test('restoreInbound normaliza ids e timestamp salvos', () => {
  const restored = restoreInbound({ seen: ['a', 'b', 7], lastTs: 123 })
  assert.deepEqual(restored, { seen: ['a', 'b', '7'], lastTs: 123 })
})

test('restoreInbound mantém no máximo 500 ids', () => {
  const ids = Array.from({ length: 600 }, (_, i) => `id-${i}`)
  const restored = restoreInbound({ seen: ids, lastTs: 10 })
  assert.equal(restored.seen.length, 500)
  assert.equal(restored.seen[0], 'id-100')
  assert.equal(restored.seen[499], 'id-599')
})

test('nextInbound ignora mensagem já vista', () => {
  const state = { seen: ['a'], lastTs: 100 }
  const result = nextInbound(state, { id: 'a', timestamp: 200 })
  assert.equal(result.ingest, false)
  assert.deepEqual(result.state, state)
})

test('nextInbound aceita mensagem nova e avança o cursor', () => {
  const state = { seen: ['a'], lastTs: 100 }
  const result = nextInbound(state, { id: 'b', timestamp: 250 })
  assert.equal(result.ingest, true)
  assert.equal(result.state.lastTs, 250)
  assert.deepEqual(result.state.seen, ['a', 'b'])
})

test('nextInbound nunca retrocede o cursor', () => {
  const state = { seen: [], lastTs: 500 }
  const result = nextInbound(state, { id: 'antiga', timestamp: 100 })
  assert.equal(result.ingest, true)
  assert.equal(result.state.lastTs, 500)
})
