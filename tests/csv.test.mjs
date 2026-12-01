import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseContactsCSV, contactsToCSV } from '../src/lib/csv.js'

test('parseContactsCSV lê nome e telefone', () => {
  const csv = 'nome;telefone\nAna;+5561996911526\nBruno;+5561996911527'
  const result = parseContactsCSV(csv)
  assert.equal(result.length, 2)
  assert.equal(result[0].name, 'Ana')
  assert.equal(result[0].phone, '+5561996911526')
  assert.equal(result[1].name, 'Bruno')
})

test('parseContactsCSV aceita cabeçalhos em inglês', () => {
  const csv = 'name,phone\nCarlos,61996911526'
  const result = parseContactsCSV(csv)
  assert.equal(result.length, 1)
  assert.equal(result[0].name, 'Carlos')
  assert.equal(result[0].phone, '61996911526')
})

test('parseContactsCSV ignora linhas vazias e sem nome', () => {
  const csv = 'nome;telefone\n\n;123\nJoão;456'
  const result = parseContactsCSV(csv)
  assert.equal(result.length, 1)
  assert.equal(result[0].name, 'João')
})

test('parseContactsCSV lê coluna interesse quando presente', () => {
  const csv = 'nome;telefone;interesse\nAna;123;Clareamento'
  const result = parseContactsCSV(csv)
  assert.equal(result[0].interest, 'Clareamento')
})

test('parseContactsCSV retorna vazio para texto vazio', () => {
  assert.deepEqual(parseContactsCSV(''), [])
})

test('contactsToCSV gera cabeçalho e linhas', () => {
  const contacts = [
    { name: 'Ana', phone: '61996911526', status: 'ai' },
    { name: 'Bruno', phone: '61996911527', status: 'human' },
  ]
  const csv = contactsToCSV(contacts)
  const lines = csv.split('\n')
  assert.equal(lines[0], 'nome;telefone;status')
  assert.ok(lines[1].startsWith('Ana;61996911526'))
  assert.equal(lines.length, 3)
})

test('contactsToCSV escapa ponto e vírgula', () => {
  const csv = contactsToCSV([{ name: 'Ana; Silva', phone: '123' }])
  assert.ok(csv.includes('"Ana; Silva"'))
})
