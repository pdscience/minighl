import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveTheme } from '../src/lib/theme.js'

test('resolveTheme respeita preferência salva válida', () => {
  assert.equal(resolveTheme('dark', false), 'dark')
  assert.equal(resolveTheme('light', true), 'light')
})

test('resolveTheme usa preferência do sistema quando não há salvo', () => {
  assert.equal(resolveTheme(null, true), 'dark')
  assert.equal(resolveTheme(null, false), 'light')
})

test('resolveTheme ignora valores inválidos e usa sistema', () => {
  assert.equal(resolveTheme('roxo', true), 'dark')
  assert.equal(resolveTheme('roxo', false), 'light')
})

test('resolveTheme padrão claro quando nada disponível', () => {
  assert.equal(resolveTheme(undefined, false), 'light')
  assert.equal(resolveTheme('', false), 'light')
})
