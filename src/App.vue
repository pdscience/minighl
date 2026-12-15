<script setup>
import { computed } from 'vue'
import { LayoutDashboard, Columns3, MessagesSquare, RefreshCw, Settings2, Users, BarChart3, Wallet, ShieldCheck } from 'lucide-vue-next'
import { useStore } from './store'
import { isSupabaseConfigured } from './lib/supabase'
import Topbar from './components/Topbar.vue'
import Sidebar from './components/Sidebar.vue'
import ToastHost from './components/ToastHost.vue'
import DashboardView from './views/DashboardView.vue'
import FunnelView from './views/FunnelView.vue'
import InboxView from './views/InboxView.vue'
import ReactivationView from './views/ReactivationView.vue'
import SettingsView from './views/SettingsView.vue'
import UsersView from './views/UsersView.vue'
import ReportsView from './views/ReportsView.vue'
import PaymentsView from './views/PaymentsView.vue'
import AdminView from './views/AdminView.vue'
import CampaignsView from './views/CampaignsView.vue'
import LoginView from './views/LoginView.vue'

const { state, setView } = useStore()
const mustLogin = computed(() => isSupabaseConfigured && !state.auth.loading && !state.auth.session)

const views = {
  dashboard: DashboardView,
  funnel: FunnelView,
  inbox: InboxView,
  reactivation: ReactivationView,
  settings: SettingsView,
  users: UsersView,
  reports: ReportsView,
  payments: PaymentsView,
  admin: AdminView,
  campaigns: CampaignsView,
}
const currentView = computed(() => views[state.activeView] || DashboardView)

const nav = [
  { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
  { id: 'funnel', label: 'Funil', icon: Columns3 },
  { id: 'inbox', label: 'Conversas', icon: MessagesSquare },
  { id: 'reactivation', label: 'Receita', icon: RefreshCw },
  { id: 'settings', label: 'Ajustes', icon: Settings2 },
  { id: 'users', label: 'Equipe', icon: Users },
  { id: 'reports', label: 'Relatórios', icon: BarChart3 },
  { id: 'campaigns', label: 'Campanhas', icon: MessagesSquare },
  { id: 'payments', label: 'Cobranças', icon: Wallet },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
]
</script>

<template>
  <div v-if="mustLogin" class="app-bg flex min-h-screen items-center justify-center p-4">
    <LoginView />
  </div>
  <div v-else class="app-bg min-h-screen">
    <Topbar />
    <Sidebar />
    <main :class="state.sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-[258px]'">
      <component :is="currentView" :key="state.activeAccountId + '-' + state.activeView" />
    </main>

    <nav class="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl sm:hidden">
      <button v-for="n in nav" :key="n.id" class="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[9px] font-bold transition" :class="state.activeView === n.id ? 'text-brand' : 'text-slate-400'" @click="setView(n.id)">
        <component :is="n.icon" :size="19" :stroke-width="state.activeView === n.id ? 2.4 : 1.8" />
        {{ n.label }}
      </button>
    </nav>

    <ToastHost />
  </div>
</template>
