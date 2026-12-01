<script setup>
import { reactive, watch, computed, ref } from 'vue'
import {
  Settings2, Sparkles, Stethoscope, HeartPulse, Scissors, Wrench,
  Save, Palette, Bot, AudioLines, BookOpen, Check, Eye, Zap, PlugZap,
  Bell, Download, Upload, FileSpreadsheet, Trash2, CalendarDays,
} from 'lucide-vue-next'
import { useStore } from '../store'
import IntegrationsPanel from '../components/IntegrationsPanel.vue'
import GooglePanel from '../components/GooglePanel.vue'
import { parseContactsCSV, contactsToCSV } from '../lib/csv'

const { state, activeAccount, applyTemplate, saveSettings, enableNotifications, toast, importContacts, addQuickReply, removeQuickReply, toggleTheme } = useStore()

const contactFile = ref(null)
const qrShortcut = ref('')
const qrText = ref('')

async function saveQuickReply() {
  await addQuickReply(qrShortcut.value, qrText.value)
  qrShortcut.value = ''
  qrText.value = ''
}

async function onImportContacts(event) {
  const file = event.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const rows = parseContactsCSV(text)
    if (!rows.length) {
      toast('Nenhum contato válido encontrado no arquivo', 'warning')
      return
    }
    const added = importContacts(rows)
    toast(added ? `${added} contato(s) importado(s)` : 'Nenhum contato novo (já existiam)', added ? 'success' : 'warning')
  } catch (error) {
    toast(`Falha ao importar: ${error.message}`, 'warning')
  } finally {
    event.target.value = ''
  }
}

function exportContacts() {
  const contacts = activeAccount.value.contacts || []
  if (!contacts.length) {
    toast('Nenhum contato para exportar', 'warning')
    return
  }
  const csv = '\uFEFF' + contactsToCSV(contacts)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `contatos-${activeAccount.value.id}-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
  toast('Contatos exportados em CSV', 'success')
}

function backupData() {
  const data = JSON.stringify(activeAccount.value, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `backup-${activeAccount.value.id}-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
  toast('Backup da subconta exportado', 'success')
}
const tab = ref('niche')
const draft = reactive({ template: '', knowledge: '', assistant: '', tone: '', brand: '', quickReplies: true, autoFallback: true })

function syncDraft() {
  Object.assign(draft, activeAccount.value.settings)
}
syncDraft()
watch(() => activeAccount.value.id, syncDraft)

const templates = [
  { key: 'odontologia', label: 'Odontologia', desc: 'Clareamento, implantes e limpeza', icon: Stethoscope, color: '#0D9488' },
  { key: 'clinica', label: 'Clínica Médica', desc: 'Consultas, exames e triagem', icon: HeartPulse, color: '#2563EB' },
  { key: 'estetica', label: 'Estética', desc: 'Botox, pele e procedimentos', icon: Scissors, color: '#DB2777' },
  { key: 'oficina', label: 'Oficina Mecânica', desc: 'Revisões, orçamentos e peças', icon: Wrench, color: '#EA580C' },
]

const preview = computed(() => `Você é ${draft.assistant}, assistente virtual da ${activeAccount.value.name}.\nTom de voz: ${draft.tone}.\n\nBASE DE CONHECIMENTO:\n${draft.knowledge}\n\nREGRAS: responder em português do Brasil, ser objetiva, coletar telefone e melhor horário, e encaminhar casos de urgência para um atendente humano.`)

function apply(t) {
  applyTemplate(t.key)
  syncDraft()
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand"><Settings2 :size="13" /> Cérebro white-label</p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Configurações do Nicho</h1>
        <p class="mt-1 text-sm text-slate-500">Personalize a IA, o conhecimento e a identidade visual de cada subconta.</p>
      </div>
      <span class="chip bg-brand-soft text-brand"><Sparkles :size="12" /> Aplicado em tempo real</span>
    </div>

    <div class="flex flex-wrap gap-2">
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'niche' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'niche'">
        <Settings2 :size="14" /> Configurações do Nicho
      </button>
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'integrations' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'integrations'">
        <PlugZap :size="14" /> Integrações (WhatsApp + IA)
      </button>
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'google' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'google'">
        <CalendarDays :size="14" /> Google (Agenda + Avaliações)
      </button>
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'system' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'system'">
        <Bell :size="14" /> Sistema & Privacidade
      </button>
    </div>

    <template v-if="tab === 'system'">
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section class="surface p-5">
          <h2 class="text-[14px] font-bold text-slate-900">Aparência</h2>
          <p class="mt-1 text-[11px] text-slate-400">Escolha entre o modo claro e o modo escuro.</p>
          <div class="mt-4 flex items-center justify-between rounded-xl border border-slate-100 p-4">
            <div>
              <p class="text-[12px] font-semibold text-slate-700">Modo {{ state.theme === 'dark' ? 'escuro' : 'claro' }}</p>
              <p class="text-[10px] text-slate-400">A preferência fica salva neste navegador.</p>
            </div>
            <button class="btn-ghost !py-2 !text-[11px]" @click="toggleTheme">
              {{ state.theme === 'dark' ? 'Usar claro' : 'Usar escuro' }}
            </button>
          </div>
        </section>

        <section class="surface p-5">
          <h2 class="text-[14px] font-bold text-slate-900">Notificações</h2>
          <p class="mt-1 text-[11px] text-slate-400">Receba avisos quando chegar mensagem nova no WhatsApp.</p>
          <div class="mt-4 flex items-center justify-between rounded-xl border border-slate-100 p-4">
            <div>
              <p class="text-[12px] font-semibold text-slate-700">Notificações do navegador</p>
              <p class="text-[10px] text-slate-400">Status: {{ state.notifications.permission }}</p>
            </div>
            <button class="btn-brand !py-2 !text-[11px]" :disabled="state.notifications.enabled" @click="enableNotifications">
              {{ state.notifications.enabled ? 'Ativadas' : 'Ativar' }}
            </button>
          </div>
        </section>

        <section class="surface p-5">
          <h2 class="text-[14px] font-bold text-slate-900">Backup & Privacidade</h2>
          <p class="mt-1 text-[11px] text-slate-400">Exporte seus dados ou gerencie a privacidade.</p>
          <div class="mt-4 space-y-2">
            <button class="btn-ghost w-full !py-3 !text-[12px]" @click="backupData">
              <Download :size="14" /> Baixar backup da subconta (JSON)
            </button>
            <p class="rounded-xl bg-amber-50 p-3 text-[10px] leading-relaxed text-amber-700">
              Para excluir dados de um cliente específico (LGPD), abra a conversa dele em Conversas e use o botão de exclusão na ficha do lead.
            </p>
          </div>
        </section>

        <section class="surface p-5">
          <h2 class="text-[14px] font-bold text-slate-900">Contatos (CSV)</h2>
          <p class="mt-1 text-[11px] text-slate-400">Importe uma lista de clientes ou exporte os contatos atuais.</p>
          <div class="mt-4 flex flex-col gap-2 sm:flex-row">
            <button class="btn-ghost flex-1 !py-3 !text-[12px]" @click="contactFile.click()">
              <Upload :size="14" /> Importar CSV
            </button>
            <button class="btn-ghost flex-1 !py-3 !text-[12px]" @click="exportContacts">
              <FileSpreadsheet :size="14" /> Exportar CSV
            </button>
            <input ref="contactFile" type="file" accept=".csv,.txt" class="hidden" @change="onImportContacts" />
          </div>
          <p class="mt-3 rounded-xl bg-slate-50 p-3 text-[10px] leading-relaxed text-slate-500">
            Formato aceito: colunas <b>nome</b> e <b>telefone</b> (e opcionalmente <b>interesse</b>), separadas por <b>;</b> ou <b>,</b>. Contatos com telefone já existente são ignorados.
          </p>
        </section>

        <section class="surface p-5">
          <h2 class="text-[14px] font-bold text-slate-900">Respostas rápidas</h2>
          <p class="mt-1 text-[11px] text-slate-400">Frases prontas para inserir no chat com um clique. Use <b>{nome}</b> para o nome do contato.</p>
          <div class="mt-4 space-y-2">
            <input v-model="qrShortcut" class="field !text-[12px]" placeholder="Atalho (ex.: Horários)" />
            <textarea v-model="qrText" rows="3" class="field resize-none !text-[12px]" placeholder="Texto da resposta"></textarea>
            <button class="btn-brand w-full !py-2.5 !text-[12px]" @click="saveQuickReply">Adicionar resposta rápida</button>
          </div>
          <div v-if="state.quickReplies.length" class="mt-4 space-y-2">
            <div v-for="q in state.quickReplies" :key="q.id" class="flex items-start gap-2 rounded-xl border border-slate-100 p-2.5">
              <div class="min-w-0 flex-1">
                <p class="text-[11px] font-bold text-slate-700">{{ q.shortcut }}</p>
                <p class="truncate text-[10px] text-slate-400">{{ q.text }}</p>
              </div>
              <button class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" @click="removeQuickReply(q.id)">
                <Trash2 :size="13" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </template>

    <template v-if="tab === 'niche'">
    <section class="surface p-5 sm:p-6">
      <div class="mb-4 flex items-center gap-2.5">
        <span class="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><Bot :size="18" /></span>
        <div>
          <h2 class="text-[14px] font-bold text-slate-900">Template de nicho</h2>
          <p class="text-[11px] text-slate-400">Preenche automaticamente prompts, regras e exemplos</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button v-for="t in templates" :key="t.key"
          class="group relative overflow-hidden rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
          :class="draft.template === t.key ? 'border-[var(--brand)] bg-brand-soft' : 'border-slate-200 bg-white hover:border-slate-300'"
          @click="apply(t)">
          <div class="flex items-start justify-between">
            <span class="grid h-9 w-9 place-items-center rounded-xl text-white shadow-sm" :style="{ background: t.color }"><component :is="t.icon" :size="17" /></span>
            <Check v-if="draft.template === t.key" :size="16" class="text-brand" />
          </div>
          <p class="mt-3 text-[13px] font-bold text-slate-800">{{ t.label }}</p>
          <p class="mt-0.5 text-[10px] leading-snug text-slate-500">{{ t.desc }}</p>
        </button>
      </div>
    </section>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-5">
      <section class="surface p-5 sm:p-6 xl:col-span-3">
        <div class="mb-4 flex items-center gap-2.5">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><BookOpen :size="18" /></span>
          <div>
            <h2 class="text-[14px] font-bold text-slate-900">Base de conhecimento da empresa</h2>
            <p class="text-[11px] text-slate-400">Serviços, horários, convênios e endereço</p>
          </div>
        </div>
        <textarea v-model="draft.knowledge" rows="9" class="field resize-none !text-[12px] leading-relaxed"></textarea>

        <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="label"><Bot :size="11" class="mr-1 inline" /> Nome da assistente virtual</label>
            <input v-model="draft.assistant" class="field !text-[12px]" placeholder="Ex.: Clara" />
          </div>
          <div>
            <label class="label"><AudioLines :size="11" class="mr-1 inline" /> Tom de voz</label>
            <select v-model="draft.tone" class="field !text-[12px]">
              <option>Profissional, empático e direto</option>
              <option>Cuidadoso, claro e acolhedor</option>
              <option>Leve, elegante e próximo</option>
              <option>Direto, técnico e confiante</option>
              <option>Descontraído e figurado</option>
            </select>
          </div>
        </div>

        <div class="mt-4">
          <label class="label"><Palette :size="11" class="mr-1 inline" /> Cor primária da marca</label>
          <div class="flex items-center gap-3">
            <input v-model="draft.brand" type="color" class="h-11 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1" />
            <input v-model="draft.brand" class="field !max-w-[200px] !text-[12px] uppercase" placeholder="#0D9488" />
            <div class="flex gap-1.5">
              <button v-for="c in ['#0D9488', '#2563EB', '#EA580C', '#DB2777', '#7C3AED']" :key="c" class="h-8 w-8 rounded-full border-2 border-white shadow transition hover:scale-110" :style="{ background: c }" @click="draft.brand = c"></button>
            </div>
          </div>
        </div>

        <div class="mt-5 space-y-2">
          <div v-for="o in [
            { key: 'quickReplies', label: 'Respostas rápidas sugeridas', desc: 'A IA sugere próximas mensagens ao atendente' },
            { key: 'autoFallback', label: 'Fallback para atendente humano', desc: 'Dúvidas não respondidas são transferidas' },
          ]" :key="o.key" class="flex items-center justify-between rounded-xl border border-slate-100 p-3">
            <div>
              <p class="text-[12px] font-semibold text-slate-700">{{ o.label }}</p>
              <p class="text-[10px] text-slate-400">{{ o.desc }}</p>
            </div>
            <button class="relative h-6 w-11 shrink-0 rounded-full transition" :class="draft[o.key] ? 'bg-[var(--brand)]' : 'bg-slate-300'" @click="draft[o.key] = !draft[o.key]">
              <span class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" :class="draft[o.key] ? 'left-5' : 'left-0.5'"></span>
            </button>
          </div>
        </div>

        <button class="btn-brand mt-6 w-full !py-3" @click="saveSettings({ ...draft })"><Save :size="16" /> Salvar e Aplicar</button>
      </section>

      <section class="space-y-5 xl:col-span-2">
        <div class="surface overflow-hidden">
          <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
            <Eye :size="16" class="text-brand" />
            <h3 class="text-[13px] font-bold text-slate-900">Preview do prompt do sistema</h3>
          </div>
          <pre class="max-h-[320px] overflow-auto whitespace-pre-wrap p-5 font-sans text-[11px] leading-relaxed text-slate-600">{{ preview }}</pre>
        </div>
        <div class="surface flex items-start gap-3 p-5">
          <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Zap :size="17" /></span>
          <div>
            <p class="text-[12px] font-bold text-slate-800">White-label ativo</p>
            <p class="mt-1 text-[11px] leading-relaxed text-slate-500">Alterações de cor e nome da assistente aparecem imediatamente no topo, nas conversas e nos resumos gerados pela IA.</p>
          </div>
        </div>
      </section>
    </div>
    </template>

    <IntegrationsPanel v-if="tab === 'integrations'" />
    <GooglePanel v-if="tab === 'google'" />
  </div>
</template>
