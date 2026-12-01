<script setup>
import {
  LayoutDashboard, Columns3, MessagesSquare, RefreshCw, Settings2,
  Sparkles, X, ChevronRight, Headphones, Users, BarChart3, Wallet, ShieldCheck,
} from 'lucide-vue-next'
import { useStore } from '../store'

const { state, setView, activeAccount } = useStore()

const menus = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard, hint: 'Painel executivo' },
  { id: 'funnel', label: 'Funil de Atendimento', icon: Columns3, hint: 'Kanban' },
  { id: 'inbox', label: 'Conversas & IA', icon: MessagesSquare, hint: 'Inbox' },
  { id: 'reactivation', label: 'Reativação & Google', icon: RefreshCw, hint: 'Receita' },
  { id: 'settings', label: 'Configurações do Nicho', icon: Settings2, hint: 'Cérebro' },
  { id: 'users', label: 'Usuários & Permissões', icon: Users, hint: 'Equipe' },
  { id: 'reports', label: 'Relatórios', icon: BarChart3, hint: 'Métricas' },
  { id: 'campaigns', label: 'Campanhas WhatsApp', icon: MessagesSquare, hint: 'Disparo em massa' },
  { id: 'payments', label: 'Pagamentos & E-mail', icon: Wallet, hint: 'Receita' },
  { id: 'admin', label: 'Administração', icon: ShieldCheck, hint: 'Global' },
]
</script>

<template>
  <template v-if="state.sidebarOpen">
    <div class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" @click="state.sidebarOpen = false"></div>
  </template>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex w-[258px] flex-col border-r border-slate-200/80 bg-white transition-transform duration-300 lg:translate-x-0"
    :class="state.sidebarOpen ? 'translate-x-0 shadow-float' : '-translate-x-full'"
  >
    <div class="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
      <div class="relative grid h-9 w-9 place-items-center rounded-xl text-white shadow-md" :style="{ background: 'var(--brand)' }">
        <Headphones :size="19" :stroke-width="2.2" />
        <span class="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400"></span>
      </div>
      <div class="flex-1">
        <p class="text-[15px] font-extrabold leading-tight tracking-tight text-slate-900">Mini<span class="text-brand">GHL</span></p>
        <p class="text-[10px] font-medium tracking-wide text-slate-400">ATENDIMENTO INTELIGENTE</p>
      </div>
      <button class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden" @click="state.sidebarOpen = false">
        <X :size="18" />
      </button>
    </div>

    <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-5">
      <p class="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</p>
      <button
        v-for="m in menus"
        :key="m.id"
        class="nav-item group"
        :class="state.activeView === m.id && 'active'"
        @click="setView(m.id)"
      >
        <component :is="m.icon" :size="18" :stroke-width="state.activeView === m.id ? 2.3 : 1.9" class="shrink-0 text-slate-400" />
        <span class="flex-1 truncate">{{ m.label }}</span>
        <ChevronRight v-if="state.activeView === m.id" :size="14" class="text-brand" />
      </button>

      <div class="mt-7 px-3">
        <p class="mb-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Subcontas</p>
        <div class="space-y-1.5">
          <button
            v-for="a in state.accounts"
            :key="a.id"
            class="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50"
            :class="a.id === activeAccount.id && 'bg-slate-50'"
            @click="state.activeView = 'dashboard'; state.sidebarOpen = false; state.activeAccountId = a.id"
          >
            <span class="h-2 w-2 shrink-0 rounded-full" :style="{ background: a.brand }"></span>
            <span class="truncate text-[12px] font-medium" :class="a.id === activeAccount.id ? 'text-slate-800' : 'text-slate-500'">{{ a.name }}</span>
          </button>
        </div>
      </div>
    </nav>

    <div class="p-3">
      <div class="relative overflow-hidden rounded-2xl bg-slate-900 p-4 text-white">
        <div class="absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl" :style="{ background: 'var(--brand)' }"></div>
        <div class="relative">
          <div class="mb-2 flex items-center gap-2">
            <span class="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><Sparkles :size="14" /></span>
            <span class="text-[12px] font-bold">Plano White Label</span>
          </div>
          <p class="text-[11px] leading-relaxed text-slate-300">Sua marca, sua experiência. 3 subcontas ativas.</p>
          <div class="mt-3 flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px]">
            <span class="text-slate-300">Uso do mês</span>
            <span class="font-bold">68%</span>
          </div>
          <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15">
            <div class="h-full rounded-full" :style="{ width: '68%', background: 'var(--brand)' }"></div>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>
