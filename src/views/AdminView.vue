<script setup>
import { computed, onMounted } from 'vue'
import { ShieldCheck, Building2, Users, MessagesSquare, ScrollText, Activity } from 'lucide-vue-next'
import { useStore } from '../store'
import {
  aggregateGlobalMetrics,
  calculateOrgMetrics,
  filterAuditLog,
  formatRelativeTime,
  getRoleBadgeColor,
} from '../lib/admin'

const { state, loadAuditLog } = useStore()

onMounted(() => {
  loadAuditLog()
})

const global = computed(() => aggregateGlobalMetrics(state.accounts || []))

const orgRows = computed(() =>
  (state.accounts || []).map((account) => {
    const metrics = calculateOrgMetrics(account)
    return {
      id: account.id,
      name: account.name,
      niche: account.niche || '',
      brand: account.brand || '#0D9488',
      role: state.auth.orgRoles?.[account.id] || 'atendente',
      ...metrics,
    }
  }),
)

const auditEntries = computed(() => filterAuditLog(state.auditLog || {}))

const actionLabel = (action) => {
  const labels = {
    'funnel.completed': 'Card concluído no funil',
    'message.sent': 'Mensagem enviada',
    'user.added': 'Usuário adicionado',
    'settings.updated': 'Configurações atualizadas',
  }
  return labels[action] || action
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
          <ShieldCheck :size="13" /> Administração
        </p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Painel Administrativo</h1>
        <p class="mt-1 text-sm text-slate-500">Visão global de todas as subcontas onde você é membro.</p>
      </div>
      <span class="chip bg-brand-soft text-brand"><Activity :size="12" /> {{ state.auth.role }}</span>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><Building2 :size="15" /><span class="text-[11px] font-bold uppercase">Subcontas</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ global.totalOrganizations }}</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><Users :size="15" /><span class="text-[11px] font-bold uppercase">Contatos</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ global.totalContacts }}</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><MessagesSquare :size="15" /><span class="text-[11px] font-bold uppercase">Mensagens</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ global.totalMessages }}</p>
      </div>
      <div class="surface p-5">
        <div class="flex items-center gap-2 text-slate-400"><ScrollText :size="15" /><span class="text-[11px] font-bold uppercase">Campanhas</span></div>
        <p class="mt-2 text-[28px] font-extrabold text-slate-900">{{ global.totalCampaigns }}</p>
      </div>
    </div>

    <section class="surface p-5">
      <h2 class="mb-4 text-[14px] font-bold text-slate-900">Desempenho por subconta</h2>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-[12px]">
          <thead>
            <tr class="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-400">
              <th class="py-2 pr-3">Subconta</th>
              <th class="py-2 pr-3">Seu papel</th>
              <th class="py-2 pr-3 text-right">Contatos</th>
              <th class="py-2 pr-3 text-right">Mensagens</th>
              <th class="py-2 pr-3 text-right">IA</th>
              <th class="py-2 pr-3 text-right">Humano</th>
              <th class="py-2 text-right">Campanhas</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in orgRows" :key="row.id" class="border-b border-slate-50">
              <td class="py-3 pr-3">
                <span class="inline-flex items-center gap-2 font-semibold text-slate-800">
                  <span class="h-2 w-2 rounded-full" :style="{ background: row.brand }"></span>
                  {{ row.name }}
                </span>
              </td>
              <td class="py-3 pr-3"><span class="chip" :class="getRoleBadgeColor(row.role)">{{ row.role }}</span></td>
              <td class="py-3 pr-3 text-right font-semibold text-slate-700">{{ row.totalContacts }}</td>
              <td class="py-3 pr-3 text-right font-semibold text-slate-700">{{ row.totalMessages }}</td>
              <td class="py-3 pr-3 text-right font-semibold text-slate-700">{{ row.aiMessages }}</td>
              <td class="py-3 pr-3 text-right font-semibold text-slate-700">{{ row.humanMessages }}</td>
              <td class="py-3 text-right font-semibold text-slate-700">{{ row.totalCampaigns }}</td>
            </tr>
            <tr v-if="!orgRows.length">
              <td colspan="7" class="py-8 text-center text-[11px] text-slate-400">Nenhuma subconta disponível.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="surface p-5">
      <h2 class="mb-4 text-[14px] font-bold text-slate-900">Trilha de auditoria</h2>
      <div v-if="auditEntries.length" class="space-y-2">
        <div v-for="entry in auditEntries" :key="entry.id" class="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
          <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><ScrollText :size="14" /></span>
          <div class="min-w-0 flex-1">
            <p class="text-[12px] font-semibold text-slate-700">{{ actionLabel(entry.action) }}</p>
            <p class="truncate text-[10px] text-slate-400">
              {{ entry.organization_id }}
              <span v-if="entry.payload?.card"> · {{ entry.payload.card }}</span>
              <span v-if="entry.payload?.stage"> · {{ entry.payload.stage }}</span>
            </p>
          </div>
          <span class="shrink-0 text-[10px] text-slate-400">{{ formatRelativeTime(entry.created_at) }}</span>
        </div>
      </div>
      <p v-else class="py-8 text-center text-[11px] text-slate-400">Nenhuma ação registrada ainda.</p>
    </section>
  </div>
</template>
