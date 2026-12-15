<script setup>
import {
  LayoutDashboard, Columns3, MessagesSquare, RefreshCw, Settings2,
  Sparkles, X, ChevronRight, ChevronDown, Headphones, Users, BarChart3, Wallet, ShieldCheck,
  Check, LogOut,
} from 'lucide-vue-next'
import { useStore } from '../store'

const { state, setView, activeAccount, selectAccount, signOut } = useStore()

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

// Abre/fecha o seletor de subcontas na parte de baixo do sidebar
const toggleSubAccountMenu = () => {
  state.accountMenuOpen = !state.accountMenuOpen
}

const selectAccountInSidebar = (id) => {
  if (id === state.activeAccountId) {
    state.accountMenuOpen = false
    return
  }
  selectAccount(id)
}
</script>

<template>
  <template v-if="state.sidebarOpen && !state.sidebarCollapsed">
    <div class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" @click="state.sidebarOpen = false"></div>
  </template>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/80 bg-white transition-all duration-300"
    :class="
      state.sidebarCollapsed
        ? 'w-16 lg:translate-x-0'
        : 'w-[258px] lg:translate-x-0 translate-x-0 shadow-float'
    "
  >
    <!-- Header da marca -->
    <div class="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
      <div class="relative grid h-9 w-9 place-items-center rounded-xl text-white shadow-md" :style="{ background: 'var(--brand)' }">
        <Headphones :size="19" :stroke-width="2.2" />
        <span class="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400"></span>
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-[15px] font-extrabold leading-tight tracking-tight text-slate-900 truncate">Mini<span class="text-brand">GHL</span></p>
        <p class="text-[10px] font-medium tracking-wide text-slate-400 truncate">ATENDIMENTO INTELIGENTE</p>
      </div>
      <button
        v-if="!state.sidebarCollapsed"
        class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
        @click="state.sidebarOpen = false"
      >
        <X :size="18" />
      </button>
      <button
        v-if="state.sidebarCollapsed"
        class="lg:flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 transition"
        @click="state.sidebarCollapsed = false"
        title="Expandir sidebar"
      >
        <ChevronRight :size="16" />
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
        <span
          class="flex-1 truncate opacity-100 transition-opacity duration-300"
          :class="{ 'opacity-0': state.sidebarCollapsed }"
          :style="{ transitionDelay: state.sidebarCollapsed ? '0ms' : '50ms' }"
        >{{ m.label }}</span>
        <ChevronRight v-if="state.activeView === m.id && !state.sidebarCollapsed" :size="14" class="text-brand" />
      </button>
    </nav>

    <!-- Parte de baixo do sidebar: seleção de subconta + sair -->
    <div class="border-t border-slate-100 p-3">
      <!-- Selecionar conta -->
      <button
        class="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 mb-2"
        @click="toggleSubAccountMenu"
      >
        <span class="h-2 w-2 shrink-0 rounded-full" :style="{ background: activeAccount.brand }"></span>
        <span class="truncate text-[12px] font-medium" :class="{ 'opacity-0': state.sidebarCollapsed }">{{ activeAccount.name }}</span>
        <ChevronDown
          v-if="!state.sidebarCollapsed"
          :size="14"
          class="text-slate-400 transition"
          :class="state.accountMenuOpen && 'rotate-180'"
        />
      </button>

      <template v-if="state.accountMenuOpen && !state.sidebarCollapsed">
        <div class="mt-1 space-y-0.5">
          <p class="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Alternar subconta</p>
          <button
            v-for="a in state.accounts"
            :key="a.id"
            class="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-slate-50"
            :class="a.id === activeAccount.id && 'bg-brand-soft'"
            @click="selectAccountInSidebar(a.id)"
          >
            <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold text-white" :style="{ background: a.brand }">{{ a.short }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[13px] font-semibold text-slate-800">{{ a.name }}</span>
              <span class="block truncate text-[11px] text-slate-500">{{ a.niche }}</span>
            </span>
            <Check v-if="a.id === activeAccount.id" :size="16" class="text-brand" />
          </button>
        </div>
      </template>

      <div class="mt-4 pt-2 border-t border-slate-100">
        <button
          class="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 text-rose-600 hover:bg-rose-50"
          @click="
            state.accountMenuOpen = false;
            signOut();
          "
        >
          <LogOut :size="18" />
          <span class="text-[12px] font-medium" :class="{ 'opacity-0': state.sidebarCollapsed }">Sair</span>
        </button>
      </div>
    </div>
  </aside>
</template>
