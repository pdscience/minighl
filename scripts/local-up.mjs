#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const EVOLUTION_DIR = path.join(ROOT, 'evolution')
const ENV_FILE = path.join(EVOLUTION_DIR, '.env')
const EXAMPLE_FILE = path.join(EVOLUTION_DIR, '.env.example')
const SERVER_ENV = path.join(ROOT, '.env.server')
const BASE_URL = 'http://localhost:8080'
const INSTANCE = process.env.EVOLUTION_INSTANCE || 'dourados'
const READY_TIMEOUT_MS = 180_000

function fail(message, hint = '') {
  console.error(`\n✖ ${message}`)
  if (hint) console.error(hint)
  process.exit(1)
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error?.code === 'ENOENT') return { missing: true }
  return { status: result.status ?? 1 }
}

function composeCommand() {
  const v2 = spawnSync('docker', ['compose', 'version'], { stdio: 'ignore' })
  if (v2.status === 0) return ['docker', ['compose']]
  const v1 = spawnSync('docker-compose', ['version'], { stdio: 'ignore' })
  if (v1.status === 0) return ['docker-compose', []]
  return null
}

function ensureEnv() {
  if (fs.existsSync(ENV_FILE)) {
    const content = fs.readFileSync(ENV_FILE, 'utf8')
    const match = content.match(/^AUTHENTICATION_API_KEY=(.*)$/m)
    const key = (match?.[1] || '').trim()
    if (key && key !== 'troque-esta-chave') {
      console.log(`• Usando evolution/.env existente (chave ${key.slice(0, 4)}…${key.slice(-4)})`)
      return key
    }
  }
  const key = crypto.randomBytes(24).toString('hex')
  const template = fs.readFileSync(EXAMPLE_FILE, 'utf8')
  fs.writeFileSync(
    ENV_FILE,
    template.replace(/^AUTHENTICATION_API_KEY=.*$/m, `AUTHENTICATION_API_KEY=${key}`),
  )
  console.log('✔ evolution/.env criado com chave aleatória forte')
  return key
}

async function ping(key) {
  try {
    const response = await fetch(`${BASE_URL}/instance/fetchInstances`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(5000),
    })
    return response.status !== 401 && response.status !== 403
  } catch {
    return false
  }
}

async function waitForApi(key) {
  const started = Date.now()
  process.stdout.write('• Aguardando a Evolution API subir')
  while (Date.now() - started < READY_TIMEOUT_MS) {
    if (await ping(key)) {
      process.stdout.write('\n✔ Evolution API respondendo em ' + BASE_URL + '\n')
      return
    }
    process.stdout.write('.')
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  process.stdout.write('\n')
  const logs = spawnSync('docker', ['compose', 'logs', '--tail', '40', 'api'], {
    cwd: EVOLUTION_DIR,
    encoding: 'utf8',
  })
  fail(
    `A API não respondeu em ${READY_TIMEOUT_MS / 1000}s.`,
    logs.stdout ? `\nÚltimos logs do container:\n${logs.stdout}` : '',
  )
}

function ensureServerEnv() {
  if (!fs.existsSync(SERVER_ENV)) {
    fs.copyFileSync(path.join(ROOT, '.env.server.example'), SERVER_ENV)
    console.log('✔ .env.server criado a partir do exemplo')
  }
}

async function main() {
  console.log('\nMini-GHL · stack local da Evolution API\n')

  if (run('docker', ['--version'], { stdio: 'ignore' }).missing) {
    fail(
      'Docker não encontrado.',
      `Instale primeiro:
  sudo apt update && sudo apt install -y docker.io docker-compose-v2
  sudo usermod -aG docker $USER && newgrp docker`,
    )
  }
  const compose = composeCommand()
  if (!compose) fail('Docker Compose não encontrado (instale docker-compose-v2).')

  const daemon = spawnSync('docker', ['info'], { encoding: 'utf8' })
  if (daemon.status !== 0) {
    const err = `${daemon.stdout || ''}${daemon.stderr || ''}`
    if (/permission denied/i.test(err)) {
      const groups = spawnSync('id', ['-nG'], { encoding: 'utf8' }).stdout || ''
      fail(
        'Seu usuário não tem permissão para falar com o Docker.',
        `O grupo "docker" ${groups.includes('docker') ? 'está ativo na sessão, mas o socket nega acesso' : 'ainda não está ativo nesta sessão'}.

Feche o terminal e abra um novo (o grupo só vale em sessões novas), depois rode:
  cd ~/Documentos/deepseek-harness/mini-ghl && npm run local:up

Se ainda falhar, confirme o grupo:
  sudo usermod -aG docker $USER
  newgrp docker      # aplica só neste terminal
  docker info        # deve funcionar sem sudo

Alternativa temporária (volta ao reiniciar):
  sudo chmod 666 /var/run/docker.sock`,
      )
    }
    fail('Não foi possível falar com o Docker daemon.', err.trim())
  }

  const key = ensureEnv()
  ensureServerEnv()

  console.log('• Subindo containers (api, postgres, redis)…')
  const up = run(compose[0], [...compose[1], 'up', '-d'], { cwd: EVOLUTION_DIR })
  if (up.status !== 0) fail('Falha ao subir os containers. Veja os logs acima.')

  await waitForApi(key)

  console.log('\n• Configurando instância e QR Code…')
  const setup = run(process.execPath, [
    path.join(ROOT, 'scripts', 'evolution-setup.mjs'),
    '--url', BASE_URL,
    '--key', key,
    '--instance', INSTANCE,
    '--write',
  ])
  if (setup.status !== 0) fail('O setup da instância falhou.')

  const qr = path.join(ROOT, 'evolution-qr.png')
  console.log(`
✔ Stack local pronta.

  1. Abra ${qr} e escaneie no WhatsApp → Aparelhos conectados.
  2. Rode: npm run bridge
  3. No app: Configurações → Integrações → Detectar bridge → Testar conexão.

  Para parar tudo: (cd evolution && ${compose.join(' ')} down)
`)
}

main().catch((error) => fail(error.message))
