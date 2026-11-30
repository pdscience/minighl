<script setup>
import { ref } from 'vue'
import { Bot, Mail, Lock, LogIn, UserPlus, ShieldCheck, Sparkles } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, signIn, signUp, enterDemo } = useStore()

const mode = ref('login')
const email = ref('')
const password = ref('')
const name = ref('')

function submit() {
  if (mode.value === 'login') signIn(email.value, password.value)
  else signUp(email.value, password.value, name.value)
}
</script>

<template>
  <div class="w-full max-w-md">
    <div class="mb-8 text-center">
      <div class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/25">
        <Bot :size="26" />
      </div>
      <h1 class="text-2xl font-black tracking-tight text-slate-900">Mini-GHL</h1>
      <p class="mt-1 text-sm text-slate-500">Gestão de atendimento com IA para negócios locais</p>
    </div>

    <form class="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60" @submit.prevent="submit">
      <div class="mb-6 flex rounded-xl bg-slate-100 p-1">
        <button type="button" class="flex-1 rounded-lg py-2 text-xs font-bold transition" :class="mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'" @click="mode = 'login'; state.auth.error = null">Entrar</button>
        <button type="button" class="flex-1 rounded-lg py-2 text-xs font-bold transition" :class="mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'" @click="mode = 'signup'; state.auth.error = null">Criar conta</button>
      </div>

      <label v-if="mode === 'signup'" class="mb-4 block">
        <span class="mb-1.5 block text-xs font-bold text-slate-600">Nome completo</span>
        <input v-model="name" type="text" required placeholder="Seu nome" class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
      </label>

      <label class="mb-4 block">
        <span class="mb-1.5 block text-xs font-bold text-slate-600">E-mail</span>
        <div class="relative">
          <Mail :size="16" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input v-model="email" type="email" required autocomplete="email" placeholder="voce@empresa.com.br" class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
        </div>
      </label>

      <label class="mb-5 block">
        <span class="mb-1.5 block text-xs font-bold text-slate-600">Senha</span>
        <div class="relative">
          <Lock :size="16" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input v-model="password" type="password" required :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" placeholder="••••••••" class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
        </div>
      </label>

      <p v-if="state.auth.error" class="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{{ state.auth.error }}</p>

      <button type="submit" :disabled="state.auth.loading" class="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/25 transition hover:brightness-110 disabled:opacity-60">
        <component :is="mode === 'login' ? LogIn : UserPlus" :size="17" />
        {{ state.auth.loading ? 'Aguarde…' : mode === 'login' ? 'Entrar na plataforma' : 'Criar minha conta' }}
      </button>

      <div class="mt-5 flex items-center justify-center gap-4 text-[11px] font-semibold text-slate-400">
        <span class="flex items-center gap-1"><ShieldCheck :size="13" /> Dados isolados por empresa</span>
        <span class="flex items-center gap-1"><Sparkles :size="13" /> IA multilíngue</span>
      </div>
    </form>

    <div class="mt-5 text-center">
      <button type="button" class="text-xs font-bold text-slate-500 underline underline-offset-4 hover:text-brand" @click="enterDemo">Explorar em modo demo (sem salvar)</button>
      <p class="mt-2 text-[11px] text-slate-400">Ao entrar, você recebe acesso às 3 subcontas de demonstração.</p>
    </div>
  </div>
</template>
