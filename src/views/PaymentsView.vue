<script setup>
import { ref, computed, onMounted } from 'vue'
import { Wallet, Mail, Copy, Send, Check, Clock3 } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, toast, createPaymentRequest, sendEmailCampaign, makePixCode, loadPayments } = useStore()

onMounted(() => {
  loadPayments()
})

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function formatMoney(value) {
  return `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
}

const tab = ref('pix')
const description = ref('')
const amount = ref(0)
const pixKey = ref('')
const phone = ref('')
const lastCode = ref('')
const emailTo = ref('')
const emailSubject = ref('')
const emailBody = ref('')
const busy = ref(false)

const previewCode = computed(() => {
  if (!pixKey.value.trim() || Number(amount.value) <= 0) return ''
  return makePixCode({ key: pixKey.value.trim(), amount: Number(amount.value) })
})

async function createPayment() {
  if (!pixKey.value.trim() || Number(amount.value) <= 0) {
    toast('Informe chave Pix e valor', 'warning')
    return
  }
  busy.value = true
  try {
    const code = await createPaymentRequest({
      description: description.value || 'Atendimento',
      amount: Number(amount.value),
      key: pixKey.value.trim(),
      phone: phone.value.trim(),
    })
    if (code) {
      lastCode.value = code
      description.value = ''
      amount.value = 0
    }
  } finally {
    busy.value = false
  }
}

function copyCode() {
  if (!lastCode.value) return
  navigator.clipboard?.writeText(lastCode.value).then(
    () => toast('Código Pix copiado', 'success'),
    () => toast('Não foi possível copiar', 'warning'),
  )
}

async function sendEmail() {
  if (!emailTo.value.trim() || !emailSubject.value.trim()) {
    toast('Informe destinatário e assunto', 'warning')
    return
  }
  busy.value = true
  try {
    const recipients = emailTo.value.split(/[,;\s]+/).filter(Boolean)
    const result = await sendEmailCampaign({
      to: recipients,
      subject: emailSubject.value,
      body: emailBody.value,
    })
    if (result) {
      emailTo.value = ''
      emailSubject.value = ''
      emailBody.value = ''
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div>
      <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand">
        <Wallet :size="13" /> Integrações de receita
      </p>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Pagamentos & E-mail</h1>
      <p class="mt-1 text-sm text-slate-500">Cobranças Pix e campanhas de e-mail para {{ activeAccount.name }}.</p>
    </div>

    <div class="flex flex-wrap gap-2">
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'pix' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'pix'">
        <Wallet :size="14" /> Cobranças Pix
      </button>
      <button class="btn-ghost !py-2 !text-[12px]" :class="tab === 'email' && '!border-[var(--brand)] !bg-brand-soft !text-brand'" @click="tab = 'email'">
        <Mail :size="14" /> Campanhas de E-mail
      </button>
    </div>

    <div v-if="tab === 'pix'" class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <section class="surface p-5">
        <h2 class="text-[14px] font-bold text-slate-900">Nova cobrança Pix</h2>
        <p class="mt-1 text-[11px] text-slate-400">Gera um BR Code (copia e cola) real, sem custo de provedor.</p>
        <div class="mt-4 space-y-3">
          <div>
            <label class="label">Descrição</label>
            <input v-model="description" class="field !text-[12px]" placeholder="Ex.: Consulta de clareamento" />
          </div>
          <div>
            <label class="label">Valor (R$)</label>
            <input v-model.number="amount" type="number" min="0" step="0.01" class="field !text-[12px]" />
          </div>
          <div>
            <label class="label">Chave Pix</label>
            <input v-model="pixKey" class="field !text-[12px]" placeholder="CPF, e-mail, telefone ou chave aleatória" />
          </div>
          <div>
            <label class="label">Telefone do cliente (opcional)</label>
            <input v-model="phone" class="field !text-[12px]" placeholder="Para enviar o código pelo WhatsApp" />
          </div>
          <button class="btn-brand w-full !py-3" :disabled="busy" @click="createPayment">
            <Check :size="16" /> Gerar cobrança
          </button>
        </div>
      </section>

      <section class="space-y-5">
        <div class="surface p-5">
          <h3 class="text-[13px] font-bold text-slate-800">Prévia do BR Code</h3>
          <p v-if="previewCode" class="mt-3 break-all rounded-xl bg-slate-50 p-3 font-mono text-[10px] text-slate-600">{{ previewCode }}</p>
          <p v-else class="mt-3 text-[11px] text-slate-400">Preencha chave e valor para ver o código.</p>
        </div>
        <div v-if="lastCode" class="surface p-5">
          <div class="flex items-center justify-between">
            <h3 class="text-[13px] font-bold text-slate-800">Último código gerado</h3>
            <button class="btn-ghost !py-1.5 !text-[11px]" @click="copyCode"><Copy :size="13" /> Copiar</button>
          </div>
          <p class="mt-3 break-all rounded-xl bg-emerald-50 p-3 font-mono text-[10px] text-emerald-800">{{ lastCode }}</p>
        </div>
      </section>

      <section class="surface p-5 xl:col-span-2">
        <div class="mb-4 flex items-center justify-between">
          <h3 class="text-[13px] font-bold text-slate-800">Histórico de cobranças</h3>
          <button class="btn-ghost !py-1.5 !text-[11px]" @click="loadPayments">Atualizar</button>
        </div>
        <div v-if="state.payments.length" class="divide-y divide-slate-100">
          <div v-for="p in state.payments" :key="p.id" class="flex items-center gap-3 py-3">
            <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Clock3 :size="14" /></span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[12px] font-semibold text-slate-700">{{ p.description }}</p>
              <p class="text-[10px] text-slate-400">{{ formatDate(p.created_at) }}</p>
            </div>
            <span class="text-[12px] font-bold text-slate-800">{{ formatMoney(p.amount) }}</span>
            <span class="chip" :class="p.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ p.status }}</span>
          </div>
        </div>
        <p v-else class="py-6 text-center text-[11px] text-slate-400">Nenhuma cobrança registrada ainda.</p>
      </section>
    </div>

    <div v-else class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <section class="surface p-5">
        <h2 class="text-[14px] font-bold text-slate-900">Nova campanha de e-mail</h2>
        <p class="mt-1 text-[11px] text-slate-400">Campanhas ficam registradas no Supabase para histórico.</p>
        <div class="mt-4 space-y-3">
          <div>
            <label class="label">Destinatários (separados por vírgula)</label>
            <input v-model="emailTo" class="field !text-[12px]" placeholder="cliente1@email.com, cliente2@email.com" />
          </div>
          <div>
            <label class="label">Assunto</label>
            <input v-model="emailSubject" class="field !text-[12px]" placeholder="Ex.: Lembrete de consulta" />
          </div>
          <div>
            <label class="label">Mensagem</label>
            <textarea v-model="emailBody" rows="5" class="field resize-none !text-[12px]" placeholder="Olá, gostaríamos de lembrar seu agendamento..."></textarea>
          </div>
          <button class="btn-brand w-full !py-3" :disabled="busy" @click="sendEmail">
            <Send :size="16" /> Registrar campanha
          </button>
        </div>
      </section>

      <section class="surface p-5">
        <h3 class="text-[13px] font-bold text-slate-800">Sobre o envio real</h3>
        <p class="mt-3 text-[11px] leading-relaxed text-slate-500">
          Para disparar e-mails de verdade, configure um provedor (SendGrid, Mailgun, Resend) e adicione a chave no servidor.
          Por enquanto a campanha é registrada no banco com status <b>pending</b>, pronta para integração com o provider.
        </p>
        <div class="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-700">
          Nenhuma chave de e-mail está configurada atualmente.
        </div>
      </section>
    </div>
  </div>
</template>
