import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldNotify, buildNotification, notificationPermissionLabel } from '../src/lib/notifications.js'

test('shouldNotify exige habilitado e permissão concedida', () => {
  assert.equal(shouldNotify(true, 'granted'), true)
  assert.equal(shouldNotify(false, 'granted'), false)
  assert.equal(shouldNotify(true, 'denied'), false)
  assert.equal(shouldNotify(true, 'default'), false)
})

test('buildNotification monta título e corpo com nome do contato', () => {
  const result = buildNotification('odisney', 'Oi, tudo bem?')
  assert.equal(result.title, 'Nova mensagem de odisney')
  assert.equal(result.body, 'Oi, tudo bem?')
})

test('buildNotification trunca mensagens longas', () => {
  const result = buildNotification('Ana', 'x'.repeat(200))
  assert.equal(result.body.length, 120)
  assert.ok(result.body.endsWith('...'))
})

test('buildNotification lida com mensagem curta sem truncar', () => {
  const result = buildNotification('Ana', 'Oi')
  assert.equal(result.body, 'Oi')
})

test('notificationPermissionLabel mapeia estados', () => {
  assert.equal(notificationPermissionLabel('granted'), 'Ativadas')
  assert.equal(notificationPermissionLabel('denied'), 'Bloqueadas')
  assert.equal(notificationPermissionLabel('default'), 'Não solicitadas')
})
