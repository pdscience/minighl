<script setup>
import { ChevronDown, Check, LogOut, MessageCircle, Bot, Pause, Menu, Bell, ShieldCheck, RefreshCw, Sun, Moon } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, selectAccount, toggleAI, refreshWhatsAppStatus, backendStatus, signOut, toggleTheme } = useStore()
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
    <div class="flex h-16 items-center gap-3 px-4 sm:px-6">
      <button
        class="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 lg:hidden"
        aria-label="Abrir menu"
        @click="state.sidebarOpen = true"
      >
        <Menu :size="21" />
      </button>

      <div class="relative">
        <button
          class="group flex items-center gap-2.5 rounded-xl border border-transparent py-1.5 pl-1 pr-2.5 transition hover:border-slate-200 hover:bg-slate-50"
          @click="state.accountMenuOpen = !state.accountMenuOpen"
        >
          <span
            class="grid h-9 w-9 place-items-center rounded-xl text-[12px] font-extrabold tracking-tight text-white shadow-sm"
            :style="{ background: `linear-gradient(135deg, ${activeAccount.brand}, ${activeAccount.brand}bb)` }"
          >{{ activeAccount.short }}</span>
          <span class="hidden text-left sm:block">
            <span class="block text-[13px] font-bold leading-tight text-slate-800">{{ activeAccount.name }}</span>
            <span class="block text-[11px] font-medium text-slate-500">{{ activeAccount.niche }} · Subconta ativa</span>
          </span>
          <ChevronDown :size="16" class="text-slate-400 transition group-hover:text-slate-600" :class="state.accountMenuOpen && 'rotate-180'" />
        </button>

        <template v-if="state.accountMenuOpen">
          <div class="fixed inset-0 z-30" @click="state.accountMenuOpen = false"></div>
          <div class="absolute left-0 top-full z-40 mt-2 w-[290px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-float animate-fade-up">
            <p class="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">Alternar subconta</p>
            <button
              v-for="a in state.accounts"
              :key="a.id"
              class="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-slate-50"
              :class="a.id === activeAccount.id && 'bg-brand-soft'"
              @click="selectAccount(a.id)"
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
      </div>

      <div class="ml-auto flex items-center gap-2 sm:gap-3">
        <button
          class="hidden items-center gap-2 rounded-full border px-3 py-1.5 md:flex"
          :class="state.whatsappStatus.ok
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : backendStatus.whatsapp
              ? 'border-amber-200 bg-amber-50 text-amber-700'
              : 'border-slate-200 bg-slate-50 text-slate-500'"
          :title="state.whatsappStatus.label"
          @click="refreshWhatsAppStatus"
        >
          <span class="relative flex h-2 w-2">
            <span v-if="state.whatsappStatus.ok" class="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-emerald-400"></span>
            <span class="relative inline-flex h-2 w-2 rounded-full" :class="state.whatsappStatus.ok ? 'bg-emerald-500' : backendStatus.whatsapp ? 'bg-amber-500' : 'bg-slate-400'"></span>
          </span>
          <span class="text-[11px] font-bold">
            {{ state.whatsappStatus.ok ? 'WhatsApp Conectado' : backendStatus.whatsapp ? 'WhatsApp ·Verificar' : 'WhatsApp · Demo' }}
          </span>
          <MessageCircle :size="13" />
          <RefreshCw :size="12" class="opacity-60" />
        </button>

        <button
          class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold transition"
          :class="activeAccount.aiEnabled ? 'border-[var(--brand)] bg-brand-soft text-brand' : 'border-slate-200 bg-slate-100 text-slate-500'"
          @click="toggleAI"
        >
          <component :is="activeAccount.aiEnabled ? Bot : Pause" :size="14" />
          <span class="hidden sm:inline">{{ activeAccount.aiEnabled ? 'IA Ativa' : 'IA Pausada' }}</span>
          <span class="sm:hidden">{{ activeAccount.aiEnabled ? 'IA' : 'Off' }}</span>
          <span class="relative h-4 w-7 rounded-full transition" :class="activeAccount.aiEnabled ? 'bg-[var(--brand)]' : 'bg-slate-300'">
            <span class="absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all" :class="activeAccount.aiEnabled ? 'left-3.5' : 'left-0.5'"></span>
          </span>
        </button>

        <button
          class="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100"
          :title="state.theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'"
          :aria-label="state.theme === 'dark' ? 'Modo claro' : 'Modo escuro'"
          @click="toggleTheme"
        >
          <component :is="state.theme === 'dark' ? Sun : Moon" :size="18" />
        </button>
        <button class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold transition border-slate-200 bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600" @click="signOut">
          <LogOut :size="14" />
          <span class="hidden sm:inline">Sair</span>
        </button>
        <button class="relative hidden rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 sm:block" aria-label="Notificações">
          <Bell :size="18" />
          <span class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
        </button>
        <div class="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 lg:flex">
          <ShieldCheck :size="14" class="text-slate-400" />
          <span class="text-[10px] font-semibold text-slate-500">White Label</span>
        </div>
        <div class="grid h-9 w-9 place-items-center rounded-full bg-slate-800 text-[11px] font-bold text-white">MG</div>
      </div>
    </div>
  </header>
</template>
