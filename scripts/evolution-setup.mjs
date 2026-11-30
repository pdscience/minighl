#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  const value = process.argv[index + 1]
  return value && !value.startsWith('--') ? value : 'true'
}

const URL_BASE = String(arg('url', process.env.EVOLUTION_URL || '')).replace(/\/$/, '')
const KEY = arg('key', process.env.EVOLUTION_API_KEY || '')
const INSTANCE = arg('instance', process.env.EVOLUTION_INSTANCE || 'dourados')
const WRITE = process.argv.includes('--write')

if (!URL_BASE || !KEY) {
  console.error(`
Uso:
  node scripts/evolution-setup.mjs --url https://sua-evolution.com --key SUA_CHAVE --instance dourados [--write]

Ou defina EVOLUTION_URL e EVOLUTION_API_KEY no ambiente / .env.server.

--write  grava EVOLUTION_URL, EVOLUTION_API_KEY e EVOLUTION_INSTANCE no .env.server
`)
  process.exit(1)
}

function mask(value) {
  if (!value) return '(vazia)'
  if (value.length <= 8) return '*'.repeat(value.length)
  return `${value.slice(0, 4)}…${value.slice(-4)}`
}

async function call(pathname, { method = 'GET', body } = {}) {
  const response = await fetch(`${URL_BASE}${pathname}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let parsed = {}
  try { parsed = text ? JSON.parse(text) : {} } catch { parsed = { raw: text } }
  return { ok: response.ok, status: response.status, body: parsed }
}

function fail(message) {
  console.error(`\n✖ ${message}`)
  process.exit(1)
}

function pickList(payload) {
  if (Array.isArray(payload)) return payload
  for (const key of ['data', 'instances', 'response']) {
    if (Array.isArray(payload?.[key])) return payload[key]
  }
  return []
}

async function main() {
  console.log(`\nEvolution API → ${URL_BASE}`)
  console.log(`Chave: ${mask(KEY)} · Instância: ${INSTANCE}\n`)

  let list = await call('/instance/fetchInstances')
  if (!list.ok && [404, 405].includes(list.status)) {
    list = await call('/instance/fetchInstances', { method: 'POST', body: {} })
  }
  if (list.status === 401 || list.status === 403) {
    fail('Chave recusada (401/403). Confira a AUTHENTICATION_API_KEY do servidor Evolution ou o token da instância.')
  }
  if (!list.ok) {
    fail(`Não consegui listar instâncias (HTTP ${list.status}). Verifique a URL: ${list.body?.message || list.body?.error || 'sem detalhes'}`)
  }

  const instances = pickList(list.body)
  console.log(`✔ Conexão OK — ${instances.length} instância(s) encontrada(s).`)

  let found = instances.find((item) => {
    const name = item?.name || item?.instanceName || item?.instance?.instanceName
    return String(name || '') === INSTANCE
  })

  if (!found) {
    console.log(`• Instância "${INSTANCE}" não existe. Criando…`)
    const created = await call('/instance/create', {
      method: 'POST',
      body: { instanceName: INSTANCE, qrcode: true, integration: 'WHATSAPP-BAILEYS' },
    })
    if (!created.ok) {
      fail(`Falha ao criar instância (HTTP ${created.status}): ${created.body?.message || created.body?.error || JSON.stringify(created.body)}`)
    }
    found = created.body
    console.log('✔ Instância criada.')
  } else {
    console.log(`✔ Instância "${INSTANCE}" já existe.`)
  }

  const token = found?.hash || found?.token || found?.apikey || found?.instance?.token || ''
  if (token) {
    console.log(`\nToken da instância (também serve como apikey):\n  ${token}\n`)
  }

  const state = await call(`/instance/connectionState/${encodeURIComponent(INSTANCE)}`)
  const current = String(state.body?.instance?.state || state.body?.state || 'unknown').toLowerCase()
  console.log(`• Estado atual: ${current}`)

  if (current !== 'open') {
    const qr = await call(`/instance/connect/${encodeURIComponent(INSTANCE)}`)
    const raw = qr.body?.base64 || qr.body?.qrcode?.base64 || qr.body?.qrcode?.code
      || qr.body?.qrcode || qr.body?.code || qr.body?.image || ''
    const value = String(raw || '')
    if (value) {
      const base64 = value.replace(/^data:image\/\w+;base64,/, '')
      const file = path.join(ROOT, 'evolution-qr.png')
      fs.writeFileSync(file, Buffer.from(base64, 'base64'))
      console.log(`✔ QR Code salvo em ${file} — abra e leia no WhatsApp (Aparelhos conectados).`)
    } else {
      console.log(`• QR indisponível agora: ${qr.body?.message || qr.body?.error || `HTTP ${qr.status}`}`)
    }
  } else {
    console.log('✔ WhatsApp já está conectado nessa instância.')
  }

  if (WRITE) {
    const file = path.join(ROOT, '.env.server')
    let content = ''
    try { content = fs.readFileSync(file, 'utf8') } catch { content = '' }
    const set = (source, name, value) => {
      const line = `${name}=${value}`
      const regex = new RegExp(`^${name}=.*$`, 'm')
      return regex.test(source) ? source.replace(regex, line) : `${source.trimEnd()}\n${line}\n`
    }
    content = set(content, 'EVOLUTION_URL', URL_BASE)
    content = set(content, 'EVOLUTION_API_KEY', KEY)
    content = set(content, 'EVOLUTION_INSTANCE', INSTANCE)
    fs.writeFileSync(file, content)
    console.log(`\n✔ .env.server atualizado. Rode: npm run bridge`)
  }

  console.log(`
Próximos passos:
  1. Leia o QR Code em evolution-qr.png (WhatsApp → Aparelhos conectados).
  2. Confira o estado: node scripts/evolution-setup.mjs --url ${URL_BASE} --key "$EVOLUTION_API_KEY" --instance ${INSTANCE}
  3. Suba o bridge: npm run bridge
  4. No app: Configurações → Integrações → Detectar bridge → Testar conexão.
`)
}

main().catch((error) => fail(error.message))
