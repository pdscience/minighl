<script setup>
import { ref } from 'vue'
import { Columns3, ArrowRight, GripVertical, Phone, Clock3, Sparkles, Plus, MoveRight, CalendarDays, Send } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, moveCard, advanceCard, addCardToFunnel, makeCalendarLink, sendCalendarLink, createCalendarEvent, toast } = useStore()

function defaultStart() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(9, 0, 0, 0)
  return date.toISOString()
}

async function scheduleCard(card) {
  const payload = {
    title: `Consulta - ${card.name}`,
    description: card.summary || card.service,
    start: card.start || defaultStart(),
  }
  if (state.google.connected) {
    const event = await createCalendarEvent(payload)
    if (event?.htmlLink) {
      window.open(event.htmlLink, '_blank', 'noopener')
    }
    return
  }
  const link = makeCalendarLink({ title: payload.title, description: payload.description })
  window.open(link, '_blank', 'noopener')
  toast('Conecte o Google nas configurações para criar o evento direto na agenda', 'ai')
}

async function sendSchedule(card) {
  await sendCalendarLink({ title: `Consulta - ${card.name}`, description: card.summary || card.service, name: card.name }, card.phone)
}
const dragging = ref(null)
const overStage = ref(null)
const showAddCardForm = ref(false)
const newCardData = ref({ name: '', phone: '', service: '' })

function onDragStart(card, stage) {
  dragging.value = { id: card.id, stage }
}
function onDrop(stage) {
  if (dragging.value) moveCard(dragging.value.id, dragging.value.stage, stage)
  dragging.value = null
  overStage.value = null
}
function onDragEnd() {
  dragging.value = null
  overStage.value = null
}

const accent = [
  'bg-sky-500', 'bg-indigo-500', 'bg-amber-500', 'bg-emerald-500',
]
const soft = [
  'bg-sky-50 text-sky-700', 'bg-indigo-50 text-indigo-700', 'bg-amber-50 text-amber-700', 'bg-emerald-50 text-emerald-700',
]
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand"><Columns3 :size="13" /> Pipeline de atendimento</p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Funil de Atendimento</h1>
        <p class="mt-1 text-sm text-slate-500">Arraste os cards entre etapas ou use o botão de avanço rápido.</p>
      </div>
      <div class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-slate-600">
        <Sparkles :size="15" class="text-brand" />
        {{ activeAccount.funnel.reduce((n, s) => n + s.cards.length, 0) }} oportunidades ativas
      </div>
    </div>

    <div class="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      <section
        v-for="(stage, si) in activeAccount.funnel"
        :key="stage.id"
        class="flex w-[280px] shrink-0 flex-col rounded-2xl border border-slate-200/80 bg-slate-100/60 transition sm:w-auto sm:flex-1"
        :class="overStage === si && 'drag-over bg-[var(--brand-soft)]'"
        @dragover.prevent="overStage = si"
        @dragleave="overStage = null"
        @drop.prevent="onDrop(si)"
      >
        <div class="flex items-center gap-2.5 border-b border-slate-200/70 px-4 py-3.5">
          <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="accent[si]"></span>
          <div class="min-w-0 flex-1">
            <h2 class="truncate text-[13px] font-bold text-slate-800">{{ stage.title }}</h2>
            <p class="truncate text-[10px] text-slate-400">{{ stage.hint }}</p>
          </div>
          <span class="chip" :class="soft[si]">{{ stage.cards.length }}</span>
        </div>

        <div class="flex-1 space-y-3 p-3">
          <article
            v-for="card in stage.cards"
            :key="card.id"
            draggable="true"
            class="group cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-md active:cursor-grabbing"
            :class="dragging?.id === card.id && 'opacity-40'"
            @dragstart="onDragStart(card, si)"
            @dragend="onDragEnd"
          >
            <div class="flex items-start gap-2">
              <GripVertical :size="14" class="mt-0.5 shrink-0 text-slate-300 group-hover:text-slate-400" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13px] font-bold text-slate-800">{{ card.name }}</p>
                <p class="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400"><Phone :size="10" /> {{ card.phone }}</p>
              </div>
              <span class="chip shrink-0 bg-brand-soft text-brand">{{ card.service }}</span>
            </div>

            <p class="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] italic leading-relaxed text-slate-500">
              <Sparkles :size="11" class="mr-1 inline text-brand" />{{ card.summary }}
            </p>

            <div class="mt-3 flex items-center justify-between gap-2">
              <span class="flex items-center gap-1 text-[10px] font-medium text-slate-400"><Clock3 :size="10" /> {{ card.time }}</span>
              <div class="flex items-center gap-1">
                <button
                  class="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-500 transition hover:bg-slate-100"
                  title="Abrir no Google Agenda"
                  @click="scheduleCard(card)"
                >
                  <CalendarDays :size="12" />
                </button>
                <button
                  class="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-500 transition hover:bg-slate-100"
                  title="Enviar link da agenda pelo WhatsApp"
                  @click="sendSchedule(card)"
                >
                  <Send :size="12" />
                </button>
                <button
                  v-if="si < activeAccount.funnel.length - 1"
                  class="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-brand transition hover:bg-[var(--brand-soft)]"
                  @click="advanceCard(si, card.id)"
                >
                  Avançar <ArrowRight :size="12" />
                </button>
                <span v-else class="chip bg-emerald-50 text-emerald-700">Concluído ✓</span>
              </div>
            </div>
          </article>

          <div class="flex w-full items-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-[11px] font-semibold text-slate-400 transition hover:border-[var(--brand)] hover:text-brand">
            <button class="flex-1 items-center justify-center gap-1.5" @click="showAddCardForm = true">
              <Plus :size="13" /> Novo lead
            </button>
          </div>

          <div v-if="showAddCardForm" class="flex w-full items-center justify-center gap-1.5">
            <div class="flex w-full max-w-md flex-col gap-2">
              <input v-model="newCardData.name" type="text" placeholder="Nome do lead" class="field w-full py-2 text-[12px] rounded-xl border border-slate-200" />
              <input v-model="newCardData.phone" type="text" placeholder="Telefone" class="field w-full py-2 text-[12px] rounded-xl border border-slate-200" />
              <input v-model="newCardData.service" type="text" placeholder="Serviço" class="field w-full py-2 text-[12px] rounded-xl border border-slate-200" />
              <div class="flex gap-2">
                <button class="flex-1 py-2 rounded-xl border border-slate-300 text-[11px] font-semibold text-slate-600 hover:bg-slate-50" @click="showAddCardForm = false">
                  Cancelar
                </button>
                <button class="flex-1 py-2 rounded-xl bg-brand text-white text-[11px] font-semibold hover:bg-brand-800" @click="
                  addCardToFunnel({ name: newCardData.name, phone: newCardData.phone, service: newCardData.service }),
                  newCardData.name = '',
                  newCardData.phone = '',
                  newCardData.service = '',
                  showAddCardForm = false
                ">
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div class="surface flex flex-wrap items-center gap-3 p-4">
      <span class="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand"><MoveRight :size="16" /></span>
      <p class="flex-1 text-[12px] text-slate-500">
        <span class="font-bold text-slate-700">Automação ativa:</span> ao mover um card para a última etapa, um pedido de avaliação do Google é agendado automaticamente para daqui a 2h.
      </p>
      <span class="chip bg-emerald-50 text-emerald-700">Gatilho configurado</span>
    </div>
  </div>
</template>
