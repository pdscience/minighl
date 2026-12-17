<script setup>
import { ref, computed, watch } from 'vue'
import {
  Phone, MessagesSquare, Users, Clock, Target, Loader2, CheckCircle2,
  AlertCircle, Play, Pause, X, Trash2, RefreshCw, Copy, ExternalLink,
} from 'lucide-vue-next'
import { useStore } from '../store'

const {
  state, activeAccount, toast,
  loadCampaigns, createCampaign, updateCampaign,
  pauseCampaign, resumeCampaign, cancelCampaign,
  loadCampaignContacts, loadCampaignLogs,
  isCampaignsConfigured,
} = useStore()

const tab = ref('nova')
const selectedCampaign = ref(null)

const campaignName = ref('')
const campaignMessage = ref('Olá {nome}, confirma seu agendamento? Responda SIM para confirmar.')
const campaignPhones = ref('')
const campaignTotalCap = ref(50)
const campaignDailyCap = ref(50)
const campaignInterval = ref(60)
const quietStart = ref('22:00')
const quietEnd = ref('08:00')

const creating = ref(false)

const contactsSelect = computed(() =>
  (activeAccount.value?.contacts || [])
    .map((c) => ({ id: c.id, name: c.name || 'Contato', phone: c.phone || '' }))
    // Contatos @lid (sem número real resolvido) não recebem campanha: ficam fora da seleção.
    .filter((c) => String(c.phone).includes('@s.whatsapp.net') || (!String(c.phone).includes('@') && String(c.phone).replace(/\D/g, '').length >= 10))
)

const selectedContactIds = ref(new Set())

function toggleContact(contactId) {
  if (selectedContactIds.value.has(contactId)) selectedContactIds.value.delete(contactId)
  else selectedContactIds.value.add(contactId)
}

function selectAllContacts() {
  contactsSelect.value.forEach((c) => selectedContactIds.value.add(c.id))
}

function clearContacts() {
  selectedContactIds.value = new Set()
}

function phoneListFromSelection() {
  return Array.from(selectedContactIds.value)
    .map((id) => contactsSelect.value.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => ({ contact_id: c.id, phone: c.phone, name: c.name }))
}

async function saveCampaign() {
  if (!campaignName.value.trim()) {
    toast('Informe o nome da campanha', 'warning')
    return
  }
  if (!campaignMessage.value.trim()) {
    toast('Informe a mensagem', 'warning')
    return
  }
  const contacts = phoneListFromSelection()
  if (!contacts.length) {
    toast('Selecione ao menos um contato', 'warning')
    return
  }
  creating.value = true
  try {
    const result = await createCampaign({
      name: campaignName.value.trim(),
      message_template: campaignMessage.value.trim(),
      total_cap: Number(campaignTotalCap.value) || 50,
      daily_cap: Number(campaignDailyCap.value) || 50,
      interval_seconds: Number(campaignInterval.value) || 60,
      quiet_hours_start: quietStart.value || '22:00',
      quiet_hours_end: quietEnd.value || '08:00',
      status: 'draft',
      contacts,
    })
    if (result.ok) {
      campaignName.value = ''
      campaignPhones.value = ''
      selectedContactIds.value = new Set()
      tab.value = 'list'
    }
  } finally {
    creating.value = false
  }
}

async function loadAll() {
  await loadCampaigns()
}

watch(() => tab.value, () => {
  if (tab.value === 'list') loadAll()
})

function statusLabel(status) {
  const labels = {
    draft: 'Rascunho',
    active: 'Ativa',
    paused: 'Pausada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
  }
  return labels[status] || status
}

function statusClass(status) {
  const base = 'text-[11px] font-bold uppercase tracking-wide px-2 py-1 rounded'
  const classes = {
    draft: `${base} bg-amber-50 text-amber-700`,
    active: `${base} bg-emerald-50 text-emerald-700`,
    paused: `${base} bg-slate-50 text-slate-500`,
    completed: `${base} bg-emerald-50/60 text-emerald-800`,
    cancelled: `${base} bg-rose-50 text-rose-700`,
  }
  return classes[status] || base
}

async function openCampaign(campaign) {
  selectedCampaign.value = campaign
  await loadCampaignContacts(campaign.id)
  await loadCampaignLogs(campaign.id)
  tab.value = 'report'
}

function formatDate(iso) {
  if (!iso) return '-'
  try {
    return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
          <MessagesSquare :size="13" /> Campanhas de WhatsApp
        </p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Disparo em massa</h1>
        <p class="mt-1 text-sm text-slate-500">
          Envie mensagens para contatos da agenda com limites de segurança para evitar bloqueios.
        </p>
      </div>

      <div v-if="!isCampaignsConfigured()" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[12px] text-slate-600">
        Bridge local não configurado. Rode <code class="font-bold">npm run bridge</code> e configure a URL e token do bridge em Integrações.
      </div>

      <button
        v-else
        class="btn-brand !py-2 !text-[11px]"
        :disabled="creating"
        @click="tab = 'nova'"
      >
        <component :is="creating ? Loader2 : MessagesSquare" :size="14" :class="creating && 'animate-spin'" />
        {{ creating ? 'Criando...' : 'Nova campanha' }}
      </button>
    </div>

    <div v-if="isCampaignsConfigured()" class="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:w-fit">
      <button
        class="btn-ghost flex-1 !py-2 !text-[12px] sm:flex-none"
        :class="tab === 'nova' && '!border-[var(--brand)] !bg-brand-soft !text-brand'"
        @click="tab = 'nova'"
      >
        Nova campanha
      </button>
      <button
        class="btn-ghost flex-1 !py-2 !text-[12px] sm:flex-none"
        :class="tab === 'list' && '!border-[var(--brand)] !bg-brand-soft !text-brand'"
        @click="tab = 'list'"
      >
        Campanhas
      </button>
    </div>

    <!-- ==================== NOVA CAMPANHA ==================== -->
    <template v-if="tab === 'nova' && isCampaignsConfigured()">
      <section class="surface p-5 sm:p-6 rounded-2xl">
        <h2 class="text-[14px] font-bold text-slate-900 mb-4">Nova campanha</h2>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label class="label">Nome da campanha</label>
            <input v-model="campaignName" class="field" placeholder="Ex: Confirmação de consultas" />
          </div>

          <div>
            <label class="label">Limite total de mensagens</label>
            <input v-model.number="campaignTotalCap" class="field" type="number" min="1" max="1000" />
            <p class="mt-1 text-[10px] text-slate-400">Padrão: 50</p>
          </div>

          <div>
            <label class="label">Limite por dia</label>
            <input v-model.number="campaignDailyCap" class="field" type="number" min="1" max="500" />
            <p class="mt-1 text-[10px] text-slate-400">Padrão: 50</p>
          </div>

          <div>
            <label class="label">Intervalo entre envios (segundos)</label>
            <input v-model.number="campaignInterval" class="field" type="number" min="30" max="3600" />
            <p class="mt-1 text-[10px] text-slate-400">Padrão: 60 (1 min)</p>
          </div>

          <div>
            <label class="label">Não enviar antes de</label>
            <input v-model="quietStart" class="field" type="time" />
          </div>

          <div>
            <label class="label">Não enviar depois de</label>
            <input v-model="quietEnd" class="field" type="time" />
          </div>
        </div>

        <div class="mt-4">
          <label class="label">Mensagem (use {nome} para o nome do contato)</label>
          <textarea
            v-model="campaignMessage"
            rows="4"
            class="field resize-none !text-[12px] leading-relaxed"
            placeholder="Olá {nome}, confirma sua consulta?"
          ></textarea>
          <p class="mt-1 text-[10px] text-slate-400">Exemplo: "Olá {nome}, sua consulta está agendada. Responda SIM para confirmar."</p>
        </div>

        <div class="mt-4 rounded-xl border border-slate-200 p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-[13px] font-bold text-slate-800">Selecionar contatos da agenda</h3>
            <div class="flex items-center gap-2">
              <button class="btn-ghost !py-1 !text-[10px]" @click="selectAllContacts">Selecionar todos</button>
              <button class="btn-ghost !py-1 !text-[10px]" @click="clearContacts">Limpar</button>
            </div>
          </div>
          <div class="max-h-60 overflow-y-auto space-y-1">
            <label v-for="c in contactsSelect" :key="c.id" class="flex items-center gap-3 rounded-lg p-2 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                :checked="selectedContactIds.has(c.id)"
                @change="toggleContact(c.id)"
                class="rounded text-brand focus:ring-brand"
              />
              <div class="flex-1 min-w-0">
                <p class="text-[12px] font-semibold text-slate-700 truncate">{{ c.name }}</p>
                <p class="text-[10px] text-slate-400 truncate">{{ c.phone }}</p>
              </div>
              <span class="text-[10px] text-slate-400">{{ selectedContactIds.size }} selecionado{{ selectedContactIds.size !== 1 ? 's' : '' }}</span>
            </label>
          </div>
          <p v-if="!contactsSelect.length" class="mt-2 text-[11px] text-slate-400">Nenhum contato na agenda desta subconta.</p>
        </div>

        <div class="mt-5 flex justify-end">
          <button
            class="btn-ghost !py-2 !text-[11px] mr-2"
            @click="tab = 'list'"
          >
            Cancelar
          </button>
          <button
            class="btn-brand !py-2 !text-[11px]"
            :disabled="creating || !campaignName.trim() || !campaignMessage.trim() || selectedContactIds.size === 0"
            @click="saveCampaign"
          >
            <component :is="creating ? Loader2 : Target" :size="14" :class="creating && 'animate-spin'" />
            {{ creating ? 'Criando...' : 'Criar campanha' }}
          </button>
        </div>
      </section>
    </template>

    <!-- ==================== LISTA DE CAMPANHAS ==================== -->
    <template v-if="tab === 'list' && isCampaignsConfigured()">
      <section class="surface p-5 sm:p-6 rounded-2xl">
        <h2 class="text-[14px] font-bold text-slate-900 mb-4">Campanhas</h2>

        <div v-if="state.campaigns.loading" class="p-4 text-center">
          <Loader2 class="animate-spin" size="20" /> Carregando…
        </div>

        <template v-else-if="!state.campaigns.list.length">
          <div class="p-10 text-center text-slate-400">
            <MessagesSquare size="32" opacity="30" />
            <p class="mt-2 text-[12px]">Nenhuma campanha criada ainda.</p>
            <button class="btn-brand mt-3 !py-1 !text-[11px]" @click="tab = 'nova'">
              Criar primeira campanha
            </button>
          </div>
        </template>

        <template v-else>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100">
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Campanha</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Status</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Progresso</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Limite</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Criado</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="c in state.campaigns.list" :key="c.id" class="hover:bg-slate-50/50">
                  <td class="py-3 text-[12px] text-slate-700 font-medium">{{ c.name }}</td>
                  <td class="py-3">
                    <span :class="statusClass(c.status)">{{ statusLabel(c.status) }}</span>
                  </td>
                  <td class="py-3 text-[12px] text-slate-600">
                    {{ c.sent_count || 0 }} / {{ c.total_cap || 50 }}
                  </td>
                  <td class="py-3 text-[11px] text-slate-500">
                    {{ c.daily_cap || 50 }}/dia · {{ c.interval_seconds || 60 }}s
                  </td>
                  <td class="py-3 text-[11px] text-slate-400">{{ formatDate(c.created_at) }}</td>
                  <td class="py-3">
                    <div class="flex items-center gap-1">
                      <button
                        v-if="c.status === 'draft'"
                        class="btn-brand !px-2 !py-1 !text-[10px]"
                        @click="updateCampaign(c.id, { status: 'active' })"
                      >
                        <Play :size="12" /> Ativar
                      </button>
                      <button
                        v-if="c.status === 'draft'"
                        class="btn-ghost !px-2 !py-1 !text-[10px]"
                        @click="openCampaign(c)"
                      >
                        <Target :size="12" /> Detalhes
                      </button>
                      <button
                        v-else
                        class="btn-ghost !px-2 !py-1 !text-[10px]"
                        @click="openCampaign(c)"
                      >
                        <RefreshCw :size="12" /> Relatório
                      </button>
                      <button
                        v-if="c.status === 'active'"
                        class="btn-ghost !px-2 !py-1 !text-[10px] text-amber-600"
                        @click="pauseCampaign(c.id)"
                      >
                        <Pause :size="12" /> Pausar
                      </button>
                      <button
                        v-if="c.status === 'paused'"
                        class="btn-ghost !px-2 !py-1 !text-[10px] text-emerald-600"
                        @click="resumeCampaign(c.id)"
                      >
                        <Play :size="12" /> Reativar
                      </button>
                      <button
                        v-if="c.status !== 'cancelled' && c.status !== 'completed'"
                        class="btn-ghost !px-2 !py-1 !text-[10px] text-rose-600"
                        @click="cancelCampaign(c.id)"
                      >
                        <X :size="12" /> Cancelar
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </template>

    <!-- ==================== RELATÓRIO ==================== -->
    <template v-if="tab === 'report' && selectedCampaign && isCampaignsConfigured()">
      <section class="surface p-5 sm:p-6 rounded-2xl">
        <div class="flex items-center justify-between mb-4">
          <div>
            <button class="btn-ghost !py-1 !text-[11px] mr-3" @click="tab = 'list'">
              <X :size="14" /> Voltar
            </button>
            <h2 class="text-[14px] font-bold text-slate-900">{{ selectedCampaign.name }}</h2>
            <span :class="statusClass(selectedCampaign.status)">{{ statusLabel(selectedCampaign.status) }}</span>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div class="rounded-xl border border-slate-200 p-4">
            <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Enviadas</p>
            <p class="text-2xl font-extrabold text-slate-900">{{ state.campaigns.summary.sent || 0 }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 p-4">
            <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Falhas</p>
            <p class="text-2xl font-extrabold text-rose-700">{{ state.campaigns.summary.failed || 0 }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 p-4">
            <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Opt-out</p>
            <p class="text-2xl font-extrabold text-amber-700">{{ state.campaigns.summary.skipped_opt_out || 0 }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 p-4">
            <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Horário</p>
            <p class="text-2xl font-extrabold text-slate-500">{{ state.campaigns.summary.skipped_quiet_hours || 0 }}</p>
          </div>
        </div>

        <div class="mt-4 rounded-xl border border-slate-200 p-4">
          <h3 class="text-[13px] font-bold text-slate-900 mb-3">Contatos</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse divide-y divide-slate-100">
              <thead>
                <tr class="border-b border-slate-100">
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Contato</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Telefone</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Status</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Data/Hora</th>
                  <th class="pb-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">Erro</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in state.campaigns.logs" :key="l.id" class="text-[11px]">
                  <td class="py-2 text-slate-700">{{ l.contact_id || '—' }}</td>
                  <td class="py-2 text-slate-600 font-mono">{{ l.phone }}</td>
                  <td class="py-2">
                    <span :class="
                      l.status === 'sent'
                        ? 'text-emerald-600'
                        : l.status === 'failed'
                          ? 'text-rose-600'
                          : 'text-slate-500'
                    ">{{ l.status }}</span>
                  </td>
                  <td class="py-2 text-slate-400 font-mono">{{ formatDate(l.sent_at) }}</td>
                  <td class="py-2 text-slate-400">{{ l.error || '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </template>

    <!-- fallback quando não configurado -->
    <template v-if="!isCampaignsConfigured() && tab !== 'nova'">
      <section class="surface p-5 sm:p-6 rounded-2xl">
        <h2 class="text-[14px] font-bold text-slate-900 mb-4">Campanhas de WhatsApp</h2>
        <div class="p-10 text-center text-slate-400">
          <AlertCircle size="32" opacity="40" />
          <p class="mt-2 text-[12px]">Configure o bridge local para usar campanhas.</p>
        </div>
      </section>
    </template>
  </div>
</template>
