<script setup>
import { reactive, watch, computed, ref } from 'vue'
import {
  MessageCircle, Bot, Link2, KeyRound, Server, QrCode, PlugZap, Cable,
  Save, RotateCcw, ShieldAlert, Eye, EyeOff, Loader2, CheckCircle2,
  AlertCircle, RefreshCw, Sparkles, Radio, ExternalLink,
} from 'lucide-vue-next'
import { useStore } from '../store'
import { AI_PROVIDERS, defaultModelFor } from '../lib/ai'

const {
  state, saveIntegrations, resetIntegrationDefaults, refreshWhatsAppStatus,
  loadQRCode, saveWebhook, testAIConnection, detectBridge, saveAutoReply,
} = useStore()

const wa = reactive({ ...state.integrations.whatsapp })
const ai = reactive({ ...state.integrations.ai })
const auto = reactive({ enabled: false, allContacts: false, allowlistText: '' })
const showWaKey = ref(false)
const showAiKey = ref(false)
const busy = reactive({ wa: false, qr: false, webhook: false, ai: false, bridge: false, auto: false })

watch(() => state.integrations.whatsapp, (v) => Object.assign(wa, v), { deep: true })
watch(() => state.integrations.ai, (v) => Object.assign(ai, v), { deep: true })
watch(() => state.autoReply, (v) => {
  auto.enabled = Boolean(v.enabled)
  auto.allContacts = Boolean(v.allContacts)
  auto.allowlistText = (v.allowlist || []).join(', ')
}, { deep: true, immediate: true })

const aiConfigured = computed(() => Boolean(ai.apiKey || wa.bridgeUrl))
const bridgeOn = computed(() => Boolean(wa.bridgeUrl))
const aiLabel = computed(() => {
  if (state.bridgeHealth?.ai?.configured) return state.bridgeHealth.ai.provider
  if (ai.apiKey) return ai.provider
  return wa.bridgeUrl ? 'Bridge' : 'Simulada'
})

async function useLocalBridge() {
  if (!wa.bridgeUrl) wa.bridgeUrl = 'http://localhost:4300'
  persist()
  busy.bridge = true
  try { await detectBridge(wa.bridgeUrl) } finally { busy.bridge = false }
}

function persist() {
  saveIntegrations({
    whatsapp: { ...wa },
    ai: { ...ai },
  })
}

function onProviderChange() {
  if (!ai.model || ai.model === defaultModelFor(ai.provider)) ai.model = defaultModelFor(ai.provider)
}

async function testWa() {
  persist()
  busy.wa = true
  try { await refreshWhatsAppStatus() } finally { busy.wa = false }
}

async function qr() {
  persist()
  busy.qr = true
  try { await loadQRCode() } finally { busy.qr = false }
}

async function webhook() {
  persist()
  busy.webhook = true
  try { await saveWebhook(wa.webhookUrl) } finally { busy.webhook = false }
}

async function testAi() {
  persist()
  busy.ai = true
  try { await testAIConnection() } finally { busy.ai = false }
}

async function saveAuto() {
  busy.auto = true
  try {
    await saveAutoReply({
      enabled: auto.enabled,
      allContacts: auto.allContacts,
      allowlist: auto.allowlistText.split(/[,;\s]+/).map((p) => p.replace(/\D/g, '')).filter(Boolean),
    })
  } finally {
    busy.auto = false
  }
}

function restore() {
  resetIntegrationDefaults()
  Object.assign(wa, state.integrations.whatsapp)
  Object.assign(ai, state.integrations.ai)
}
</script>

<template>
  <div class="space-y-5">
    <section class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div class="flex items-center gap-3">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><PlugZap :size="19" /></span>
          <div>
            <h2 class="text-[14px] font-bold text-slate-900">Integrações reais</h2>
            <p class="text-[11px] text-slate-500">WhatsApp via Evolution API e IA de verdade — aplicadas sem rebuild</p>
          </div>
        </div>
        <span class="chip" :class="state.whatsappStatus.ok && aiConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
          <component :is="state.whatsappStatus.ok && aiConfigured ? CheckCircle2 : AlertCircle" :size="13" />
          {{ state.whatsappStatus.ok && aiConfigured ? 'Tudo pronto' : 'Configuração pendente' }}
        </span>
      </div>

      <div class="border-b border-slate-100 bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white"><Cable :size="19" /></span>
            <div>
              <h2 class="text-[14px] font-bold">Bridge local (recomendado)</h2>
              <p class="text-[11px] text-slate-300">Envia e recebe WhatsApp e chama a IA sem ngrok — as chaves ficam no servidor.</p>
            </div>
          </div>
          <span class="chip" :class="bridgeOn ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-slate-300'">
            <component :is="bridgeOn ? CheckCircle2 : AlertCircle" :size="12" />
            {{ bridgeOn ? 'Bridge configurado' : 'Opcional' }}
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr_auto]">
          <div>
            <label class="label !text-slate-300">URL do bridge</label>
            <input v-model="wa.bridgeUrl" class="field !border-white/15 !bg-white/10 !text-[12px] !text-white placeholder:!text-slate-400" placeholder="http://localhost:4300" />
          </div>
          <div>
            <label class="label !text-slate-300">Token do bridge (opcional)</label>
            <input v-model="wa.bridgeToken" type="password" class="field !border-white/15 !bg-white/10 !text-[12px] !text-white placeholder:!text-slate-400" placeholder="BRIDGE_TOKEN" />
          </div>
          <div class="flex items-end">
            <button class="w-full rounded-xl bg-white px-4 py-2.5 text-[12px] font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60" :disabled="busy.bridge" @click="useLocalBridge">
              <Loader2 v-if="busy.bridge" :size="14" class="mr-1 inline animate-spin" />
              <PlugZap v-else :size="14" class="mr-1 inline" />
              Detectar bridge
            </button>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-1 gap-2 text-[10px] text-slate-300 sm:grid-cols-2">
          <p class="rounded-lg bg-white/5 px-3 py-2">WhatsApp: <b class="text-white">{{ state.whatsappStatus.label }}</b></p>
          <p class="rounded-lg bg-white/5 px-3 py-2">IA no servidor: <b class="text-white">{{ state.bridgeHealth?.ai?.configured ? `${state.bridgeHealth.ai.provider}/${state.bridgeHealth.ai.model}` : 'não detectada' }}</b></p>
        </div>

        <div class="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="grid h-8 w-8 place-items-center rounded-lg bg-emerald-400/15 text-emerald-300"><Bot :size="15" /></span>
              <div>
                <p class="text-[12px] font-bold text-white">Resposta automática 24/7</p>
                <p class="text-[10px] text-slate-300">Com o app fechado, o bridge continua respondendo pela IA.</p>
              </div>
            </div>
            <span class="chip" :class="state.autoReply.enabled ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-slate-300'">
              {{ state.autoReply.enabled ? (state.autoReply.dryRun ? 'Ativa (teste)' : 'Ativa') : 'Desativada' }}
            </span>
          </div>

          <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-start">
            <label class="flex items-center gap-2 pt-2 text-[11px] font-semibold text-slate-200">
              <input v-model="auto.enabled" type="checkbox" class="h-4 w-4 accent-emerald-400" />
              Ativar
            </label>
            <div>
              <input
                v-model="auto.allowlistText"
                :disabled="auto.allContacts"
                class="field !border-white/15 !bg-white/10 !text-[12px] !text-white placeholder:!text-slate-400 disabled:opacity-50"
                placeholder="Números permitidos: 5567999999999, 5567999999999"
              />
              <label class="mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-300">
                <input v-model="auto.allContacts" type="checkbox" class="h-3 w-3 accent-emerald-400" />
                Responder todos os contatos (inclui pessoais — use com cuidado)
              </label>
            </div>
            <button class="rounded-xl bg-white px-4 py-2.5 text-[12px] font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60" :disabled="busy.auto" @click="saveAuto">
              <Loader2 v-if="busy.auto" :size="14" class="mr-1 inline animate-spin" />
              <Save v-else :size="14" class="mr-1 inline" />
              Salvar
            </button>
          </div>

          <p class="mt-2 text-[10px] leading-relaxed text-slate-400">
            <span v-if="state.autoReply.appOnline">App aberto: ele responde e o bridge fica em espera.</span>
            <span v-else>App fechado: o bridge assume as respostas.</span>
            <span v-if="state.autoReply.stats?.replies"> · {{ state.autoReply.stats.replies }} resposta(s) automática(s)</span>
            <span v-if="!auto.allContacts && !auto.allowlistText.trim()"> · Sem números na lista, ninguém é respondido.</span>
          </p>
        </div>

        <p class="mt-3 text-[10px] leading-relaxed text-slate-400">
          Passo a passo: copie <code class="rounded bg-white/10 px-1">.env.server.example</code> para <code class="rounded bg-white/10 px-1">.env.server</code>, preencha e rode <code class="rounded bg-white/10 px-1">npm run bridge</code>. Depois clique em <b class="text-slate-200">Detectar bridge</b>.
        </p>
      </div>

      <div class="grid grid-cols-1 gap-5 p-5 sm:p-6 xl:grid-cols-2">
        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 sm:p-5">
          <div class="mb-4 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="grid h-9 w-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700"><MessageCircle :size="17" /></span>
              <div>
                <h3 class="text-[13px] font-bold text-slate-800">WhatsApp</h3>
                <p class="text-[10px] text-slate-400">Evolution API ou API oficial da Meta</p>
              </div>
            </div>
            <span class="chip" :class="state.whatsappStatus.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'">
              <span class="h-1.5 w-1.5 rounded-full" :class="state.whatsappStatus.ok ? 'bg-emerald-500' : 'bg-slate-400'"></span>
              {{ state.whatsappStatus.label }}
            </span>
          </div>

          <div class="space-y-3">
            <div>
              <label class="label"><Server :size="11" class="mr-1 inline" /> Provedor</label>
              <select v-model="wa.provider" class="field !text-[12px]">
                <option value="evolution">Evolution API</option>
                <option value="meta">Meta Graph API (oficial)</option>
              </select>
            </div>

            <template v-if="wa.provider === 'evolution'">
              <div>
                <label class="label">URL base da Evolution API</label>
                <input v-model="wa.apiUrl" class="field !text-[12px]" placeholder="https://evolution.seudominio.com" />
              </div>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label class="label"><KeyRound :size="11" class="mr-1 inline" /> API Key</label>
                  <div class="relative">
                    <input v-model="wa.apiKey" :type="showWaKey ? 'text' : 'password'" class="field !pr-10 !text-[12px]" placeholder="apikey da Evolution" />
                    <button class="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" @click="showWaKey = !showWaKey" aria-label="Mostrar chave">
                      <component :is="showWaKey ? EyeOff : Eye" :size="15" />
                    </button>
                  </div>
                </div>
                <div>
                  <label class="label">Nome da instância</label>
                  <input v-model="wa.instance" class="field !text-[12px]" placeholder="Ex.: minha-empresa" />
                </div>
              </div>
              <div>
                <label class="label"><Link2 :size="11" class="mr-1 inline" /> URL do webhook</label>
                <input v-model="wa.webhookUrl" class="field !text-[12px]" placeholder="https://seu-tunnel.ngrok-free.app/webhook/evolution" />
              </div>
              <div>
                <label class="label"><Radio :size="11" class="mr-1 inline" /> URL do bridge de mensagens</label>
                <input v-model="wa.bridgeUrl" class="field !text-[12px]" placeholder="https://seu-tunnel.ngrok-free.app" />
                <p class="mt-1 text-[10px] leading-snug text-slate-400">Mesma URL do webhook, sem o caminho. É por onde o app recebe as mensagens.</p>
              </div>
              <div>
                <label class="label"><KeyRound :size="11" class="mr-1 inline" /> Token do bridge (opcional)</label>
                <input v-model="wa.bridgeToken" type="password" class="field !text-[12px]" placeholder="Mesmo valor de BRIDGE_TOKEN" />
              </div>
            </template>

            <template v-else>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label class="label">Phone Number ID</label>
                  <input v-model="wa.phoneId" class="field !text-[12px]" placeholder="Ex.: 123456789012345" />
                </div>
                <div>
                  <label class="label"><KeyRound :size="11" class="mr-1 inline" /> Token de acesso</label>
                  <input v-model="wa.token" :type="showWaKey ? 'text' : 'password'" class="field !text-[12px]" placeholder="EAAG..." />
                </div>
              </div>
              <p class="rounded-xl bg-blue-50 p-3 text-[10px] leading-relaxed text-blue-700">
                Com a API oficial, configure o webhook de mensagens no painel da Meta apontando para seu domínio público.
              </p>
            </template>

            <div class="flex flex-wrap gap-2 pt-1">
              <button class="btn-ghost !py-2 !text-[12px]" :disabled="busy.wa" @click="testWa">
                <Loader2 v-if="busy.wa" :size="14" class="animate-spin" />
                <RefreshCw v-else :size="14" />
                Testar conexão
              </button>
              <button v-if="wa.provider === 'evolution'" class="btn-ghost !py-2 !text-[12px]" :disabled="busy.qr" @click="qr">
                <Loader2 v-if="busy.qr" :size="14" class="animate-spin" />
                <QrCode v-else :size="14" />
                QR Code
              </button>
              <button v-if="wa.provider === 'evolution'" class="btn-ghost !py-2 !text-[12px]" :disabled="busy.webhook" @click="webhook">
                <Loader2 v-if="busy.webhook" :size="14" class="animate-spin" />
                <Link2 v-else :size="14" />
                Aplicar webhook
              </button>
            </div>

            <div v-if="state.qrCode" class="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <img :src="state.qrCode" alt="QR Code do WhatsApp" class="h-44 w-44 rounded-lg" />
              <p class="text-[10px] text-slate-500">Abra o WhatsApp → Aparelhos conectados → Conectar aparelho</p>
            </div>

            <div v-if="wa.provider === 'evolution'" class="rounded-xl bg-slate-100/80 p-3 text-[10px] leading-relaxed text-slate-500">
              <p class="mb-1 font-bold text-slate-600">Com o bridge local (recomendado):</p>
              <p>1. Preencha Evolution e IA no <code class="rounded bg-white px-1">.env.server</code>.</p>
              <p>2. Rode <code class="rounded bg-white px-1">npm run bridge</code> e mantenha aberto.</p>
              <p>3. Clique em <b>Detectar bridge</b> — envio, recebimento e IA passam pelo servidor, sem ngrok.</p>
              <p class="mt-1">Sem bridge, preencha URL, API Key e instância aqui e use um webhook público para receber mensagens.</p>
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 sm:p-5">
          <div class="mb-4 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="grid h-9 w-9 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Bot :size="17" /></span>
              <div>
                <h3 class="text-[13px] font-bold text-slate-800">Inteligência Artificial</h3>
                <p class="text-[10px] text-slate-400">Respostas, resumos e extração de leads</p>
              </div>
            </div>
            <span class="chip" :class="aiConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'">
              <component :is="aiConfigured ? CheckCircle2 : AlertCircle" :size="12" />
              {{ aiLabel }}
            </span>
          </div>

          <div class="space-y-3">
            <div>
              <label class="label">Provedor</label>
              <select v-model="ai.provider" class="field !text-[12px]" @change="onProviderChange">
                <option v-for="p in AI_PROVIDERS" :key="p.key" :value="p.key">{{ p.label }}</option>
              </select>
            </div>
            <div>
              <label class="label"><KeyRound :size="11" class="mr-1 inline" /> Chave de API</label>
              <div class="relative">
                <input v-model="ai.apiKey" :type="showAiKey ? 'text' : 'password'" class="field !pr-10 !text-[12px]" placeholder="sk-..." />
                <button class="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" @click="showAiKey = !showAiKey" aria-label="Mostrar chave">
                  <component :is="showAiKey ? EyeOff : Eye" :size="15" />
                </button>
              </div>
            </div>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="label">Modelo</label>
                <input v-model="ai.model" class="field !text-[12px]" :placeholder="defaultModelFor(ai.provider)" />
              </div>
              <div>
                <label class="label">Base URL (opcional)</label>
                <input v-model="ai.baseUrl" class="field !text-[12px]" placeholder="https://api.openai.com/v1" />
              </div>
            </div>

            <button class="btn-ghost !py-2 !text-[12px]" :disabled="busy.ai" @click="testAi">
              <Loader2 v-if="busy.ai" :size="14" class="animate-spin" />
              <Sparkles v-else :size="14" />
              Testar IA
            </button>

            <div class="rounded-xl bg-indigo-50 p-3 text-[10px] leading-relaxed text-indigo-700">
              A IA usa o template, o tom e a base de conhecimento da aba <b>Configurações do Nicho</b>. Sem chave, as respostas usam o fallback local.
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
        <p class="flex items-start gap-2 text-[10px] leading-relaxed text-slate-500">
          <ShieldAlert :size="14" class="mt-0.5 shrink-0 text-amber-500" />
          Chaves ficam apenas neste navegador (localStorage). Para produção, mova-as para um backend ou Edge Function.
        </p>
        <div class="flex gap-2">
          <button class="btn-ghost !py-2 !text-[12px]" @click="restore"><RotateCcw :size="14" /> Restaurar .env</button>
          <button class="btn-brand !py-2 !text-[12px]" @click="persist"><Save :size="14" /> Salvar integrações</button>
        </div>
      </div>
    </section>

    <section class="surface flex items-start gap-3 p-5">
      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><ExternalLink :size="17" /></span>
      <div>
        <p class="text-[12px] font-bold text-slate-800">Fluxo completo ativo</p>
        <p class="mt-1 text-[11px] leading-relaxed text-slate-500">Cliente envia mensagem → webhook → bridge → inbox → IA responde no WhatsApp → ficha do lead atualizada automaticamente.</p>
      </div>
    </section>
  </div>
</template>
