<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import {
  MessagesSquare, Search, Bot, UserRound, Send, PauseCircle, PlayCircle,
  Sparkles, Phone, Copy, Clock3, Globe, Tag, Zap, ArrowLeft, CheckCheck,
  FileText, Paperclip, Trash2,
} from 'lucide-vue-next'
import { useStore } from '../store'
import { sendMedia } from '../lib/whatsapp'

const { state, activeAccount, selectedContact, filteredContacts, selectContact, sendMessage, takeOver, handBackToAI, generateProposal, copyProposal, filledTemplate, toast, deleteContactData, addContactTag, removeContactTag, scheduleMessage, cancelScheduledMessage } = useStore()

const draft = ref('')
const newTag = ref('')
const schedText = ref('')
const schedAt = ref('')
const mobilePane = ref('list')
const chatScroll = ref(null)

const contactScheduled = computed(() =>
  (state.scheduledMessages || []).filter((m) => m.contact_id === selectedContact.value?.id),
)

async function scheduleSelected() {
  if (!selectedContact.value) return
  await scheduleMessage({ contactId: selectedContact.value.id, body: schedText.value, sendAt: schedAt.value })
  schedText.value = ''
  schedAt.value = ''
}

function addTag() {
  if (!selectedContact.value || !newTag.value.trim()) return
  addContactTag(selectedContact.value.id, newTag.value)
  newTag.value = ''
}
const showTemplates = ref(false)
const showQuickReplies = ref(false)
const fileInput = ref(null)
const sendingFile = ref(false)
const deleteConfirm = ref(false)

function applyQuickReply(reply) {
  const name = selectedContact.value?.name || ''
  draft.value = filledTemplate(reply.text, { nome: name.split(' ')[0] || name })
  showQuickReplies.value = false
}

function confirmDeleteContact() {
  deleteConfirm.value = true
}

async function deleteContact() {
  if (!selectedContact.value) return
  await deleteContactData(selectedContact.value.id)
  deleteConfirm.value = false
}

async function onFileSelected(event) {
  const file = event.target.files?.[0]
  if (!file || !selectedContact.value) return
  sendingFile.value = true
  try {
    const result = await sendMedia(selectedContact.value.phone, file, draft.value.trim())
    if (result.ok) {
      toast('Arquivo enviado pelo WhatsApp', 'success')
      draft.value = ''
    } else {
      toast(`Falha ao enviar arquivo: ${result.reason || result.error || 'erro'}`, 'warning')
    }
  } finally {
    sendingFile.value = false
    event.target.value = ''
  }
}

function applyTemplate(template) {
  const name = selectedContact.value?.name || ''
  draft.value = filledTemplate(template.text, { nome: name.split(' ')[0] || name })
  showTemplates.value = false
}

const filters = [
  { id: 'all', label: 'Todos' },
  { id: 'ai', label: 'IA Atendendo' },
  { id: 'human', label: 'Ação Humana' },
]

const counts = computed(() => ({
  all: activeAccount.value.contacts.length,
  ai: activeAccount.value.contacts.filter((c) => c.status === 'ai').length,
  human: activeAccount.value.contacts.filter((c) => c.status === 'human').length,
}))

const initials = (name) => name.split(' ').map((n) => n[0]).slice(0, 2).join('')

function submit() {
  if (!draft.value.trim()) return
  sendMessage(draft.value)
  draft.value = ''
  mobilePane.value = 'chat'
}

function openContact(id) {
  selectContact(id)
  mobilePane.value = 'chat'
}

watch(
  () => selectedContact.value?.messages.length,
  async () => {
    await nextTick()
    if (chatScroll.value) chatScroll.value.scrollTop = chatScroll.value.scrollHeight
  },
)
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-4 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand"><MessagesSquare :size="13" /> Central de atendimento</p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Conversas & IA</h1>
        <p class="mt-1 text-sm text-slate-500">Acompanhe, assuma e responda conversas em tempo real.</p>
      </div>
      <div class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-500">
        <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
        {{ counts.ai }} com IA · <span class="text-orange-500">{{ counts.human }} ação humana</span>
      </div>
    </div>

    <div class="mb-3 flex gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden">
      <button v-for="p in [{ id: 'list', label: 'Contatos' }, { id: 'chat', label: 'Conversa' }, { id: 'lead', label: 'Ficha' }]" :key="p.id"
        class="flex-1 rounded-lg py-2 text-[12px] font-bold transition" :class="mobilePane === p.id ? 'text-white' : 'text-slate-500'"
        :style="mobilePane === p.id ? { background: 'var(--brand)' } : {}" @click="mobilePane = p.id">{{ p.label }}</button>
    </div>

    <div class="surface grid min-h-[640px] grid-cols-1 overflow-hidden lg:grid-cols-[270px_minmax(0,1fr)_290px]">
      <!-- Coluna 1 -->
      <aside class="flex flex-col border-r border-slate-100" :class="mobilePane === 'list' ? 'flex' : 'hidden lg:flex'">
        <div class="border-b border-slate-100 p-3">
          <div class="relative">
            <Search :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input v-model="state.searchContacts" class="field !py-2 !pl-9 !text-[12px]" placeholder="Buscar contato..." />
          </div>
          <div class="mt-3 flex gap-1.5">
            <button v-for="f in filters" :key="f.id"
              class="rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition"
              :class="state.inboxFilter === f.id ? (f.id === 'human' ? 'bg-orange-500 text-white' : 'bg-[var(--brand)] text-white') : 'bg-slate-100 text-slate-500 hover:bg-slate-200'"
              @click="state.inboxFilter = f.id">
              {{ f.label }} <span class="opacity-70">{{ counts[f.id] }}</span>
            </button>
          </div>
          <div v-if="state.tagFilter" class="mt-2 flex items-center gap-2">
            <span class="chip bg-brand-soft text-brand"><Tag :size="10" /> {{ state.tagFilter }}</span>
            <button class="text-[10px] font-bold text-slate-400 hover:text-rose-600" @click="state.tagFilter = ''">Limpar filtro</button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto">
          <button v-for="c in filteredContacts.filter((c) => !state.searchContacts || c.name.toLowerCase().includes(state.searchContacts.toLowerCase()))" :key="c.id"
            class="flex w-full items-start gap-2.5 border-b border-slate-50 px-3 py-3 text-left transition hover:bg-slate-50"
            :class="selectedContact?.id === c.id && 'bg-brand-soft'"
            @click="openContact(c.id)">
            <div class="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white" :style="{ background: c.color }">
              {{ initials(c.name) }}
              <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white" :class="c.status === 'ai' ? 'bg-brand' : 'bg-orange-500'"></span>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <p class="truncate text-[12px] font-bold text-slate-800">{{ c.name }}</p>
                <span v-if="c.unread" class="ml-auto grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">{{ c.unread }}</span>
              </div>
              <p class="mt-0.5 truncate text-[10px] text-slate-500">{{ c.messages[c.messages.length - 1]?.text }}</p>
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span class="chip" :class="c.status === 'ai' ? 'bg-brand-soft text-brand' : 'bg-orange-50 text-orange-600'">
                  <component :is="c.status === 'ai' ? Bot : UserRound" :size="9" /> {{ c.status === 'ai' ? 'IA' : 'Humano' }}
                </span>
                <span v-for="tag in (c.tags || [])" :key="tag" class="chip cursor-pointer bg-slate-100 text-slate-600" @click.stop="state.tagFilter = tag">{{ tag }}</span>
                <span class="text-[9px] text-slate-400">{{ c.messages[c.messages.length - 1]?.time }}</span>
              </div>
            </div>
          </button>
          <p v-if="!filteredContacts.length" class="p-6 text-center text-xs text-slate-400">Nenhum contato neste filtro.</p>
        </div>
      </aside>

      <!-- Coluna 2 -->
      <section class="flex min-w-0 flex-col" :class="mobilePane === 'chat' ? 'flex' : 'hidden lg:flex'">
        <template v-if="selectedContact">
          <div class="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <button class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden" @click="mobilePane = 'list'"><ArrowLeft :size="17" /></button>
            <div class="grid h-9 w-9 place-items-center rounded-full text-[11px] font-bold text-white" :style="{ background: selectedContact.color }">{{ initials(selectedContact.name) }}</div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13px] font-bold text-slate-800">{{ selectedContact.name }}</p>
              <p class="flex items-center gap-1 text-[10px] text-slate-400"><Phone :size="10" /> {{ selectedContact.phone }}</p>
            </div>
            <span class="chip" :class="selectedContact.status === 'ai' ? 'bg-brand-soft text-brand' : 'bg-orange-50 text-orange-600'">
              <component :is="selectedContact.status === 'ai' ? Bot : UserRound" :size="10" />
              {{ selectedContact.status === 'ai' ? 'IA Atendendo' : 'Ação Humana' }}
            </span>
            <button v-if="selectedContact.status === 'ai'" class="btn-ghost !px-2.5 !py-1.5 !text-[10px]" @click="takeOver">
              <PauseCircle :size="13" /> <span class="hidden sm:inline">Assumir conversa</span>
            </button>
            <button v-else class="btn-ghost !px-2.5 !py-1.5 !text-[10px]" @click="handBackToAI">
              <PlayCircle :size="13" /> <span class="hidden sm:inline">Devolver à IA</span>
            </button>
          </div>

          <div ref="chatScroll" class="flex-1 space-y-4 overflow-y-auto bg-[#f8fafc] p-4" style="max-height: 420px">
            <div class="mx-auto w-fit rounded-full bg-white px-3 py-1 text-[10px] font-semibold text-slate-400 shadow-sm">Hoje</div>
            <div v-for="(m, i) in selectedContact.messages" :key="i" class="flex flex-col" :class="m.from === 'contact' ? 'items-start' : 'items-end'">
              <div class="mb-1 flex items-center gap-1.5 text-[10px] font-bold" :class="m.from === 'contact' ? 'text-slate-400' : m.from === 'ai' ? 'text-brand' : m.from === 'human' ? 'text-indigo-600' : 'text-slate-400'">
                <component :is="m.from === 'ai' ? Bot : m.from === 'human' ? UserRound : m.from === 'contact' ? UserRound : Zap" :size="11" />
                {{ m.from === 'ai' ? `Agente IA · ${activeAccount.settings.assistant}` : m.from === 'human' ? 'Atendente Humano' : m.from === 'contact' ? selectedContact.name : 'Sistema' }}
                <span class="font-medium text-slate-300">{{ m.time }}</span>
              </div>
              <div class="message-bubble"
                :class="m.from === 'contact' ? 'rounded-tl-sm border border-slate-200 bg-white text-slate-700'
                  : m.from === 'ai' ? 'rounded-tr-sm bg-brand-soft text-slate-800 ring-1 ring-[var(--brand-ring)]'
                  : m.from === 'human' ? 'rounded-tr-sm bg-indigo-600 text-white'
                  : 'rounded-xl bg-slate-200 text-center text-[11px] text-slate-500'">
                {{ m.text }}
                <CheckCheck v-if="m.from === 'human' || m.from === 'ai'" :size="12" class="ml-2 inline opacity-50" />
              </div>
            </div>
          </div>

          <form class="border-t border-slate-100 p-3" @submit.prevent="submit">
            <div v-if="showTemplates && state.templates.length" class="mb-2 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
              <button v-for="t in state.templates" :key="t.id" type="button"
                class="block w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-white"
                @click="applyTemplate(t)">
                <p class="text-[11px] font-bold text-slate-700">{{ t.name }}</p>
                <p class="truncate text-[10px] text-slate-400">{{ t.text }}</p>
              </button>
            </div>
            <p v-if="showTemplates && !state.templates.length" class="mb-2 rounded-xl bg-amber-50 p-2 text-[10px] text-amber-700">
              Nenhum modelo cadastrado ainda.
            </p>
            <div v-if="showQuickReplies && state.quickReplies.length" class="mb-2 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
              <button v-for="q in state.quickReplies" :key="q.id" type="button"
                class="block w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-white"
                @click="applyQuickReply(q)">
                <p class="text-[11px] font-bold text-slate-700">{{ q.shortcut }}</p>
                <p class="truncate text-[10px] text-slate-400">{{ q.text }}</p>
              </button>
            </div>
            <p v-if="showQuickReplies && !state.quickReplies.length" class="mb-2 rounded-xl bg-amber-50 p-2 text-[10px] text-amber-700">
              Nenhuma resposta rápida cadastrada. Adicione em Ajustes → Sistema.
            </p>
            <div class="flex items-center gap-2">
              <button type="button" class="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50" title="Modelos de mensagem" @click="showTemplates = !showTemplates">
                <FileText :size="16" />
              </button>
              <button type="button" class="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50" title="Respostas rápidas" @click="showQuickReplies = !showQuickReplies">
                <Zap :size="16" />
              </button>
              <button type="button" class="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50" title="Anexar imagem, áudio ou documento" @click="fileInput.click()">
                <Paperclip :size="16" />
              </button>
              <input ref="fileInput" type="file" class="hidden" accept="image/*,audio/*,.pdf,.doc,.docx,.txt" @change="onFileSelected" />
              <input v-model="draft" class="field !py-2.5 !text-[12px]" placeholder="Escreva uma resposta..." />
              <button type="submit" class="btn-brand !h-[38px] !w-[38px] !rounded-xl !p-0" aria-label="Enviar mensagem"><Send :size="15" /></button>
            </div>
          </form>
        </template>
      </section>

      <!-- Coluna 3 -->
      <aside class="border-l border-slate-100 bg-slate-50/40 p-4" :class="mobilePane === 'lead' ? 'block' : 'hidden lg:block'">
        <template v-if="selectedContact">
          <div class="mb-4 flex items-center gap-2">
            <span class="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand"><Sparkles :size="16" /></span>
            <div>
              <h3 class="text-[13px] font-bold text-slate-800">Ficha do Lead</h3>
              <p class="text-[10px] text-slate-400">Extraída automaticamente pela IA</p>
            </div>
          </div>

          <div class="space-y-2">
            <div v-for="f in [
              { icon: Tag, label: 'Interesse', value: selectedContact.lead.interest },
              { icon: CheckCheck, label: selectedContact.lead.fieldLabel, value: selectedContact.lead.fieldValue },
              { icon: Zap, label: 'Urgência', value: selectedContact.lead.urgency },
              { icon: Clock3, label: 'Melhor horário', value: selectedContact.lead.bestTime },
              { icon: Globe, label: 'Origem', value: selectedContact.lead.origin },
              { icon: Sparkles, label: 'Valor estimado', value: selectedContact.lead.value },
            ]" :key="f.label" class="rounded-xl border border-slate-200 bg-white p-3">
              <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><component :is="f.icon" :size="11" /> {{ f.label }}</p>
              <p class="mt-1 text-[12px] font-semibold text-slate-700">{{ f.value }}</p>
            </div>
          </div>

          <div class="mt-4 rounded-xl border border-slate-200 bg-white p-3">
            <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><Tag :size="11" /> Etiquetas</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span v-for="tag in (selectedContact.tags || [])" :key="tag" class="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">
                {{ tag }}
                <button class="text-brand/70 hover:text-rose-600" @click="removeContactTag(selectedContact.id, tag)">×</button>
              </span>
              <span v-if="!(selectedContact.tags || []).length" class="text-[10px] text-slate-400">Sem etiquetas</span>
            </div>
            <div class="mt-2 flex gap-1.5">
              <input v-model="newTag" class="field !py-1.5 !text-[11px]" placeholder="Nova etiqueta" @keyup.enter="addTag" />
              <button class="btn-ghost !py-1.5 !text-[11px]" @click="addTag">Add</button>
            </div>
          </div>

          <div class="mt-4 rounded-xl border border-slate-200 bg-white p-3">
            <p class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><Clock3 :size="11" /> Agendar mensagem</p>
            <div class="mt-2 space-y-1.5">
              <textarea v-model="schedText" rows="2" class="field resize-none !text-[11px]" placeholder="Mensagem a enviar no futuro"></textarea>
              <input v-model="schedAt" type="datetime-local" class="field !py-1.5 !text-[11px]" />
              <button class="btn-brand w-full !py-2 !text-[11px]" @click="scheduleSelected">Agendar</button>
            </div>
            <div v-if="contactScheduled.length" class="mt-2 space-y-1">
              <div v-for="m in contactScheduled" :key="m.id" class="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1">
                <span class="min-w-0 flex-1 truncate text-[10px] text-slate-500">{{ new Date(m.send_at).toLocaleString('pt-BR') }} · {{ m.body }}</span>
                <button class="text-[10px] font-bold text-rose-500" @click="cancelScheduledMessage(m.id)">×</button>
              </div>
            </div>
          </div>

          <button class="btn-brand mt-4 w-full !py-2.5 !text-[11px]" @click="generateProposal">
            <Sparkles :size="14" /> Gerar proposta / resumo rápido
          </button>
          <div v-if="state.proposal" class="mt-3 rounded-xl border border-brand bg-white p-3">
            <div class="mb-2 flex items-center justify-between">
              <p class="text-[10px] font-bold uppercase tracking-wide text-brand">Resumo gerado</p>
              <button class="text-slate-400 hover:text-brand" @click="copyProposal"><Copy :size="13" /></button>
            </div>
            <pre class="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-600">{{ state.proposal }}</pre>
          </div>
          <p class="mt-4 text-center text-[10px] text-slate-400">Atualizado em tempo real pela IA</p>

          <div class="mt-4 border-t border-slate-200 pt-3">
            <button
              class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50"
              @click="confirmDeleteContact"
            >
              <Trash2 :size="12" /> Excluir dados do cliente (LGPD)
            </button>
            <p v-if="deleteConfirm" class="mt-2 rounded-lg bg-rose-50 p-2 text-center text-[10px] text-rose-700">
              Tem certeza? Isso apaga o contato e todas as mensagens dele.
            </p>
            <button v-if="deleteConfirm" class="mt-2 w-full rounded-lg bg-rose-600 py-2 text-[11px] font-bold text-white" @click="deleteContact">
              Confirmar exclusão
            </button>
          </div>
        </template>
      </aside>
    </div>
  </div>
</template>
