import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  messagesByDay,
  messagesByRole,
  averageResponseMinutes,
  funnelConversion,
  revenueEstimate,
  toCSV,
} from '../src/lib/reports.js'

test('messagesByDay agrupa mensagens por dia', () => {
  const messages = [
    { created_at: '2026-11-30T10:00:00Z', body: 'a' },
    { created_at: '2026-11-30T11:00:00Z', body: 'b' },
    { created_at: '2026-12-01T10:00:00Z', body: 'c' },
  ]
  const result = messagesByDay(messages)
  assert.equal(result.length, 2)
  assert.equal(result[0].day, '2026-11-30')
  assert.equal(result[0].total, 2)
  assert.equal(result[1].day, '2026-12-01')
  assert.equal(result[1].total, 1)
})

test('messagesByDay retorna vazio quando não há mensagens', () => {
  assert.deepEqual(messagesByDay([]), [])
})

test('messagesByRole conta mensagens por autor', () => {
  const messages = [
    { author_role: 'human' },
    { author_role: 'ai' },
    { author_role: 'ai' },
    { author_role: 'contact' },
  ]
  const result = messagesByRole(messages)
  assert.equal(result.ai, 2)
  assert.equal(result.human, 1)
  assert.equal(result.contact, 1)
  assert.equal(result.total, 4)
})

test('messagesByRole retorna zeros quando não há mensagens', () => {
  const result = messagesByRole([])
  assert.equal(result.ai, 0)
  assert.equal(result.human, 0)
  assert.equal(result.contact, 0)
  assert.equal(result.total, 0)
})

test('averageResponseMinutes calcula média entre contato e IA', () => {
  const messages = [
    { author_role: 'contact', created_at: '2026-11-30T10:00:00Z' },
    { author_role: 'ai', created_at: '2026-11-30T10:05:00Z' },
    { author_role: 'contact', created_at: '2026-11-30T11:00:00Z' },
    { author_role: 'ai', created_at: '2026-11-30T11:15:00Z' },
  ]
  assert.equal(averageResponseMinutes(messages), 10)
})

test('averageResponseMinutes retorna 0 quando não há respostas', () => {
  assert.equal(averageResponseMinutes([]), 0)
  assert.equal(averageResponseMinutes([{ author_role: 'contact', created_at: '2026-11-30T10:00:00Z' }]), 0)
})

test('funnelConversion calcula total e taxa por etapa', () => {
  const funnel = [
    { id: 's0', title: 'Novo Lead', cards: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }] },
    { id: 's1', title: 'Qualificado', cards: [{ id: '1' }, { id: '2' }] },
    { id: 's2', title: 'Agendado', cards: [{ id: '1' }] },
  ]
  const result = funnelConversion(funnel)
  assert.equal(result.length, 3)
  assert.equal(result[0].count, 4)
  assert.equal(result[1].count, 2)
  assert.equal(result[1].rate, 50)
  assert.equal(result[2].rate, 25)
})

test('funnelConversion lida com funil vazio', () => {
  assert.deepEqual(funnelConversion([]), [])
})

test('revenueEstimate soma valores estimados dos cards', () => {
  const funnel = [
    { cards: [{ value: 'R$ 290,00' }, { value: 'R$ 450,00' }] },
    { cards: [{ value: 'R$ 120,00' }] },
  ]
  assert.equal(revenueEstimate(funnel), 860)
})

test('revenueEstimate retorna 0 quando não há valores', () => {
  assert.equal(revenueEstimate([]), 0)
  assert.equal(revenueEstimate([{ cards: [{}] }]), 0)
})

test('toCSV gera csv com cabeçalho e linhas', () => {
  const rows = [
    { name: 'Ana', phone: '11999999999' },
    { name: 'Bob', phone: '11888888888' },
  ]
  const csv = toCSV(rows, ['name', 'phone'])
  assert.equal(csv, 'name;phone\nAna;11999999999\nBob;11888888888')
})

test('toCSV escapa valores com ponto e vírgula', () => {
  const csv = toCSV([{ name: 'Ana; Silva' }], ['name'])
  assert.equal(csv, 'name\n"Ana; Silva"')
})
