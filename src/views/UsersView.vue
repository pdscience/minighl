<script setup>
import { ref, computed, onMounted } from 'vue'
import { Users, UserPlus, Trash2, ShieldCheck, Mail, Loader2 } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, loadOrganizationUsers, addUserToOrganization, removeUserFromOrganization } = useStore()

const email = ref('')
const role = ref('atendente')
const busy = ref(false)

onMounted(() => {
  loadOrganizationUsers()
})

const users = computed(() => state.auth.orgUsers || [])

async function addUser() {
  if (!email.value.trim()) return
  busy.value = true
  try {
    await addUserToOrganization(email.value.trim(), role.value)
    email.value = ''
    role.value = 'atendente'
  } finally {
    busy.value = false
  }
}

async function removeUser(userId) {
  await removeUserFromOrganization(userId)
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
          <Users :size="13" /> Equipe da subconta
        </p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Usuários & Permissões</h1>
        <p class="mt-1 text-sm text-slate-500">Gerencie quem acessa {{ activeAccount.name }} e o que cada um pode fazer.</p>
      </div>
      <span class="chip bg-brand-soft text-brand"><ShieldCheck :size="12" /> Isolado por subconta</span>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-5">
      <section class="surface p-5 sm:p-6 xl:col-span-3">
        <div class="mb-4 flex items-center gap-2.5">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><Users :size="18" /></span>
          <div>
            <h2 class="text-[14px] font-bold text-slate-900">Membros da organização</h2>
            <p class="text-[11px] text-slate-400">{{ users.length }} usuário(s) com acesso</p>
          </div>
        </div>

        <div v-if="users.length" class="divide-y divide-slate-100">
          <div v-for="u in users" :key="u.user_id" class="flex items-center gap-3 py-3.5">
            <div class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
              {{ (u.email || '?').slice(0, 2).toUpperCase() }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-1.5 truncate text-[13px] font-bold text-slate-800">
                <Mail :size="12" class="shrink-0 text-slate-400" /> {{ u.email }}
              </p>
              <p class="text-[10px] text-slate-400">Adicionado em {{ new Date(u.createdAt).toLocaleDateString('pt-BR') }}</p>
            </div>
            <span class="chip" :class="u.role === 'admin' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'">
              {{ u.role }}
            </span>
            <button
              class="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              :title="u.user_id === state.auth.user?.id ? 'Você não pode se remover' : 'Remover usuário'"
              :disabled="u.user_id === state.auth.user?.id"
              @click="removeUser(u.user_id)"
            >
              <Trash2 :size="15" />
            </button>
          </div>
        </div>
        <p v-else class="py-8 text-center text-[12px] text-slate-400">
          Nenhum usuário adicionado ainda. Use o formulário ao lado para convidar um atendente.
        </p>
      </section>

      <section class="surface p-5 sm:p-6 xl:col-span-2">
        <div class="mb-4 flex items-center gap-2.5">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><UserPlus :size="18" /></span>
          <div>
            <h2 class="text-[14px] font-bold text-slate-900">Adicionar usuário</h2>
            <p class="text-[11px] text-slate-400">O usuário precisa já ter uma conta no sistema</p>
          </div>
        </div>

        <div class="space-y-4">
          <div>
            <label class="label">E-mail do usuário</label>
            <input v-model="email" type="email" class="field !text-[12px]" placeholder="atendente@empresa.com.br" />
          </div>
          <div>
            <label class="label">Permissão</label>
            <select v-model="role" class="field !text-[12px]">
              <option value="atendente">Atendente — responde conversas</option>
              <option value="gerente">Gerente — vê relatórios</option>
              <option value="admin">Admin — acesso total</option>
            </select>
          </div>
          <button class="btn-brand w-full !py-3" :disabled="busy || !email.trim()" @click="addUser">
            <Loader2 v-if="busy" :size="16" class="animate-spin" />
            <UserPlus v-else :size="16" />
            Adicionar à subconta
          </button>
        </div>

        <div class="mt-5 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-700">
          <b>Importante:</b> o usuário precisa ter criado conta no app (cadastro prévio). O convite por e-mail será adicionado em uma próxima versão.
        </div>
      </section>
    </div>
  </div>
</template>
