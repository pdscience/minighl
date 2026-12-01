import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  googleCalendarUrl,
  googleReviewUrl,
  pixPayload,
  emailCampaignPayload,
} from '../src/lib/integrations.js'

test('googleCalendarUrl gera link com título e datas', () => {
  const url = googleCalendarUrl({
    title: 'Consulta com Dr. Carlos',
    description: 'Clareamento dental',
    start: '20261202T090000',
    end: '20261202T100000',
  })
  assert.ok(url.startsWith('https://calendar.google.com/calendar/render?'))
  assert.ok(url.includes('action=TEMPLATE'))
  assert.ok(url.includes('text=Consulta+com+Dr.+Carlos'))
  assert.ok(url.includes('dates=20261202T090000%2F20261202T100000'))
})

test('googleCalendarUrl funciona sem descrição', () => {
  const url = googleCalendarUrl({ title: 'Consulta', start: '20261202T090000' })
  assert.ok(url.includes('text=Consulta'))
  assert.ok(!url.includes('details='))
})

test('googleReviewUrl retorna URL do perfil quando é link do Google', () => {
  const url = 'https://www.google.com/maps/place/Dourados+Odontologia'
  assert.equal(googleReviewUrl(url, 'Dourados Odontologia'), url)
})

test('googleReviewUrl gera busca quando não há link válido', () => {
  const url = googleReviewUrl('', 'Dourados Odontologia')
  assert.ok(url.startsWith('https://www.google.com/maps/search/?api=1&query='))
  assert.ok(url.includes(encodeURIComponent('Dourados Odontologia')))
})

test('pixPayload gera BR Code com chave, valor e CRC', () => {
  const payload = pixPayload({
    key: 'portoinforsistem@gmail.com',
    amount: 290,
    name: 'Dourados Odontologia',
    city: 'Dourados',
  })
  assert.ok(payload.startsWith('000201'))
  assert.ok(payload.includes('5802BR'))
  assert.ok(payload.includes('5920Dourados Odontologia'))
  assert.ok(payload.includes('5406290.00'))
  assert.equal(payload.slice(-4).length, 4)
  assert.ok(/^[0-9A-F]{4}$/.test(payload.slice(-4)))
})

test('pixPayload gera payload sem valor quando não informado', () => {
  const payload = pixPayload({ key: 'chave-teste', name: 'Loja' })
  assert.ok(!payload.includes('5406'))
  assert.equal(payload.slice(-4).length, 4)
})

test('emailCampaignPayload monta payload com destinatários e texto', () => {
  const payload = emailCampaignPayload({
    to: ['a@teste.com', 'b@teste.com'],
    subject: 'Lembrete',
    body: 'Olá!',
  })
  assert.deepEqual(payload.to, ['a@teste.com', 'b@teste.com'])
  assert.equal(payload.subject, 'Lembrete')
  assert.equal(payload.body, 'Olá!')
})

test('emailCampaignPayload rejeita lista vazia', () => {
  assert.equal(emailCampaignPayload({ to: [], subject: 'x', body: 'y' }), null)
})
