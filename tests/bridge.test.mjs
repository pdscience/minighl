import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

process.env.BRIDGE_TOKEN = 'token-de-teste'
const { createBridgeHandler } = await import('../server/webhook.mjs')

const server = http.createServer(createBridgeHandler)
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
after(() => new Promise((resolve) => server.close(resolve)))

function request(path, { method = 'GET', body } = {}) {
  const { port } = server.address()
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method }, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => resolve({ status: res.statusCode, body: data }))
    })
    req.on('error', reject)
    if (body) req.write(body)
    req.end()
  })
}

test('GET /health responde sem token', async () => {
  const response = await request('/health')
  assert.equal(response.status, 200)
  assert.equal(JSON.parse(response.body).ok, true)
})

test('POST /send sem token é rejeitado', async () => {
  const response = await request('/send', { method: 'POST', body: '{}' })
  assert.equal(response.status, 401)
})

test('corpo maior que 1 MB é rejeitado com 413', async () => {
  const response = await request('/ai/chat?token=token-de-teste', {
    method: 'POST',
    body: JSON.stringify({ messages: 'x'.repeat(1_000_001) }),
  })
  assert.equal(response.status, 413)
})
