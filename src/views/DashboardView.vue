<script setup>
import { computed } from 'vue'
import {
  Sparkles, TrendingUp, ArrowUpRight, Phone, Clock3, MessageSquareText,
  Bot, CalendarCheck, RefreshCw, Star, ChevronRight, Flame, Activity,
} from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, setView, selectContact, reportMetrics } = useStore()

const iconFor = { Bot, CalendarCheck, RefreshCw, Star }
const metrics = computed(() => reportMetrics())

const maxDay = computed(() => Math.max(1, ...metrics.value.messagesByDay.map((d) => d.total)))
const maxStage = computed(() => Math.max(1, ...metrics.value.funnelStages.map((s) => s.count)))
const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
})

function openConversation(id) {
  selectContact(id)
  setView('inbox')
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
          <Activity :size="13" /> Painel executivo
        </p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{{ greeting }}, gestor 👋</h1>
        <p class="mt-1 text-sm capitalize text-slate-500">{{ today }} · Aqui está o desempenho de {{ activeAccount.name }}</p>
      </div>
      <button class="btn-ghost" @click="state.toasts.push({ id: Date.now(), text: 'Relatório semanal preparado para download', type: 'success' })">
        <ArrowUpRight :size="16" /> Relatório semanal
      </button>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="k in activeAccount.kpis" :key="k.key" class="surface group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div class="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-brand-soft blur-2xl transition group-hover:opacity-100"></div>
        <div class="relative flex items-start justify-between">
          <span class="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand">
            <component :is="iconFor[k.icon]" :size="21" :stroke-width="2" />
          </span>
          <span class="chip bg-emerald-50 text-emerald-700"><TrendingUp :size="11" /> {{ k.trend }}</span>
        </div>
        <p class="relative mt-4 text-[32px] font-extrabold leading-none tracking-tight text-slate-900">{{ k.value }}</p>
        <p class="relative mt-2 text-[13px] font-semibold text-slate-700">{{ k.label }}</p>
        <p class="relative mt-1 text-[11px] font-medium text-slate-400">{{ k.sub }}</p>
      </div>
    </div>

    <!-- Métricas reais do Supabase -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="surface p-5">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Mensagens no período</p>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.totalMessages }}</p>
        <p class="text-[11px] text-slate-400">
          {{ metrics.messagesByRole.ai }} IA · {{ metrics.messagesByRole.human }} humano · {{ metrics.messagesByRole.contact }} contato
        </p>
      </div>
      <div class="surface p-5">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Tempo médio de resposta</p>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.avgResponseMinutes }}<span class="text-sm text-slate-400"> min</span></p>
        <p class="text-[11px] text-slate-400">Entre mensagem do cliente e resposta da IA</p>
      </div>
      <div class="surface p-5">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Cards no funil</p>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.totalCards }}</p>
        <p class="text-[11px] text-slate-400">Oportunidades ativas</p>
      </div>
      <div class="surface p-5">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Receita estimada</p>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">R$ {{ metrics.revenueEstimate.toLocaleString('pt-BR') }}</p>
        <p class="text-[11px] text-slate-400">Soma dos valores dos cards</p>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <section class="surface p-5">
        <h3 class="mb-4 text-[13px] font-bold text-slate-800">Mensagens por dia</h3>
        <div v-if="metrics.messagesByDay.length" class="space-y-2">
          <div v-for="d in metrics.messagesByDay" :key="d.day" class="flex items-center gap-3">
            <span class="w-20 shrink-0 text-[10px] text-slate-400">{{ d.day.slice(5) }}</span>
            <div class="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full" :style="{ width: (d.total / maxDay * 100) + '%', background: 'var(--brand)' }"></div>
            </div>
            <span class="w-6 text-right text-[11px] font-bold text-slate-600">{{ d.total }}</span>
          </div>
        </div>
        <p v-else class="py-6 text-center text-[11px] text-slate-400">Sem mensagens registradas ainda.</p>
      </section>

      <section class="surface p-5">
        <h3 class="mb-4 text-[13px] font-bold text-slate-800">Funil de conversão</h3>
        <div v-if="metrics.funnelStages.length" class="space-y-2">
          <div v-for="s in metrics.funnelStages" :key="s.id" class="flex items-center gap-3">
            <span class="w-28 shrink-0 truncate text-[10px] text-slate-400">{{ s.title }}</span>
            <div class="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full" :style="{ width: (s.count / maxStage * 100) + '%', background: 'var(--brand)' }"></div>
            </div>
            <span class="w-12 text-right text-[11px] font-bold text-slate-600">{{ s.count }} · {{ s.rate }}%</span>
          </div>
        </div>
        <p v-else class="py-6 text-center text-[11px] text-slate-400">Funil sem etapas cadastradas.</p>
      </section>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-5">
      <section class="surface xl:col-span-3">
        <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div class="flex items-center gap-2.5">
            <span class="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600"><Flame :size="17" /></span>
            <div>
              <h2 class="text-[14px] font-bold text-slate-900">Últimas oportunidades quentes</h2>
              <p class="text-[11px] text-slate-400">Leads prontos para fechar agora</p>
            </div>
          </div>
          <span class="chip bg-slate-100 text-slate-500">{{ activeAccount.opportunities.length }} leads</span>
        </div>

        <div class="divide-y divide-slate-100">
          <div v-for="o in activeAccount.opportunities" :key="o.id" class="flex flex-wrap items-center gap-3 px-5 py-4 transition hover:bg-slate-50/60">
            <div class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white" :style="{ background: activeAccount.brand }">
              {{ o.name.split(' ').map((n) => n[0]).slice(0, 2).join('') }}
            </div>
            <div class="min-w-[180px] flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <p class="text-[13px] font-bold text-slate-800">{{ o.name }}</p>
                <span class="chip bg-brand-soft text-brand">{{ o.service }}</span>
              </div>
              <p class="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                <span class="inline-flex items-center gap-1"><Phone :size="11" /> {{ o.phone }}</span>
                <span class="inline-flex items-center gap-1"><Clock3 :size="11" /> {{ o.time }}</span>
              </p>
              <p class="mt-1.5 text-[12px] italic text-slate-500">“{{ o.summary }}”</p>
            </div>
            <div class="flex items-center gap-3">
              <div class="hidden text-right sm:block">
                <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Score IA</p>
                <p class="text-[15px] font-extrabold text-emerald-600">{{ o.score }}%</p>
              </div>
              <button class="btn-brand !px-3 !py-2 !text-[12px]" @click="openConversation(o.contactId)">
                <MessageSquareText :size="14" /> Ver conversa
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="surface overflow-hidden xl:col-span-2">
        <div class="relative overflow-hidden bg-slate-900 px-5 py-5 text-white">
          <div class="absolute -right-10 -top-16 h-40 w-40 rounded-full opacity-25 blur-3xl" :style="{ background: 'var(--brand)' }"></div>
          <div class="relative flex items-center gap-3">
            <span class="grid h-10 w-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10"><Sparkles :size="19" /></span>
            <div>
              <p class="text-[13px] font-bold">Resumo Executivo da IA</p>
              <p class="text-[10px] text-slate-400">Insights da semana · {{ activeAccount.niche }}</p>
            </div>
            <span class="ml-auto h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>
          </div>
        </div>
        <div class="p-5">
          <p class="text-[14px] font-semibold leading-relaxed text-slate-800">{{ activeAccount.insights?.headline }}</p>
          <div class="mt-4 space-y-3">
            <div v-for="(b, i) in activeAccount.insights?.bullets || []" :key="i" class="flex gap-3 rounded-xl bg-slate-50 p-3">
              <span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" :style="{ background: 'var(--brand)' }">{{ i + 1 }}</span>
              <p class="text-[12px] leading-relaxed text-slate-600">{{ b }}</p>
            </div>
          </div>
          <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span class="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"><Bot :size="13" /> Gerado por {{ activeAccount.settings?.assistant }}</span>
            <button class="flex items-center gap-1 text-[11px] font-bold text-brand hover:underline" @click="setView('inbox')">Ver conversas <ChevronRight :size="13" /></button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
