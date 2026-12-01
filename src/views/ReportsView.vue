<script setup>
import { computed, ref } from 'vue'
import { BarChart3, Download, MessageSquare, Clock3, TrendingUp, Wallet } from 'lucide-vue-next'
import { useStore } from '../store'
import { toCSV } from '../lib/reports'

const { state, activeAccount, reportMetrics, toast } = useStore()

const metrics = computed(() => reportMetrics())
const maxDay = computed(() => Math.max(1, ...metrics.value.messagesByDay.map((d) => d.total)))

function exportCSV() {
  const rows = metrics.value.messagesByDay.map((d) => ({ dia: d.day, mensagens: d.total }))
  if (!rows.length) {
    toast('Sem dados para exportar', 'warning')
    return
  }
  const csv = '\uFEFF' + toCSV(rows, ['dia', 'mensagens'])
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `relatorio-${activeAccount.value.id}-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
  toast('Relatório exportado em CSV', 'success')
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
          <BarChart3 :size="13" /> Inteligência de dados
        </p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Relatórios</h1>
        <p class="mt-1 text-sm text-slate-500">Métricas reais de {{ activeAccount.name }} armazenadas no Supabase.</p>
      </div>
      <button class="btn-ghost" @click="exportCSV">
        <Download :size="16" /> Exportar CSV
      </button>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><MessageSquare :size="15" /><span class="text-[11px] font-bold uppercase">Mensagens</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.totalMessages }}</p>
        <p class="text-[11px] text-slate-400">{{ metrics.messagesByRole.ai }} IA · {{ metrics.messagesByRole.human }} humano</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><Clock3 :size="15" /><span class="text-[11px] font-bold uppercase">Resp. média</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.avgResponseMinutes }}<span class="text-sm text-slate-400"> min</span></p>
        <p class="text-[11px] text-slate-400">Cliente → IA</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><TrendingUp :size="15" /><span class="text-[11px] font-bold uppercase">Funil</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ metrics.totalCards }}</p>
        <p class="text-[11px] text-slate-400">Cards ativos</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><Wallet :size="15" /><span class="text-[11px] font-bold uppercase">Estimativa</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">R$ {{ metrics.revenueEstimate.toLocaleString('pt-BR') }}</p>
        <p class="text-[11px] text-slate-400">Receita potencial</p>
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
        <p v-else class="py-8 text-center text-[11px] text-slate-400">Nenhuma mensagem salva ainda. Envie mensagens pelo chat para ver dados aqui.</p>
      </section>

      <section class="surface p-5">
        <h3 class="mb-4 text-[13px] font-bold text-slate-800">Distribuição por autor</h3>
        <div class="space-y-3">
          <div v-for="r in [
            { label: 'IA', value: metrics.messagesByRole.ai, color: 'var(--brand)' },
            { label: 'Humano', value: metrics.messagesByRole.human, color: '#4f46e5' },
            { label: 'Contato', value: metrics.messagesByRole.contact, color: '#f59e0b' },
          ]" :key="r.label" class="flex items-center gap-3">
            <span class="w-16 shrink-0 text-[11px] text-slate-500">{{ r.label }}</span>
            <div class="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full" :style="{ width: (metrics.totalMessages ? r.value / metrics.totalMessages * 100 : 0) + '%', background: r.color }"></div>
            </div>
            <span class="w-6 text-right text-[11px] font-bold text-slate-600">{{ r.value }}</span>
          </div>
        </div>
      </section>
    </div>

    <section class="surface p-5">
      <h3 class="mb-4 text-[13px] font-bold text-slate-800">Conversão do funil</h3>
      <div v-if="metrics.funnelStages.length" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="s in metrics.funnelStages" :key="s.id" class="rounded-xl border border-slate-200 p-4">
          <p class="truncate text-[12px] font-bold text-slate-700">{{ s.title }}</p>
          <p class="mt-2 text-[24px] font-extrabold text-slate-900">{{ s.count }}</p>
          <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full" :style="{ width: s.rate + '%', background: 'var(--brand)' }"></div>
          </div>
          <p class="mt-1 text-[10px] text-slate-400">{{ s.rate }}% do primeiro estágio</p>
        </div>
      </div>
      <p v-else class="py-8 text-center text-[11px] text-slate-400">Funil sem etapas. Adicione leads em Funil de Atendimento.</p>
    </section>
  </div>
</template>
