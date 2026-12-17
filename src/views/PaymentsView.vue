<script setup>
import { ref, onMounted } from 'vue'
import { Mail, Send, Clock3, RefreshCw } from 'lucide-vue-next'
import { useStore } from '../store'

const { state, activeAccount, toast, sendEmailCampaign, loadEmailCampaigns } = useStore()

onMounted(() => {
  loadEmailCampaigns()
})

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function recipientsText(campaign) {
  return Array.isArray(campaign?.recipients) ? campaign.recipients.join(', ') : String(campaign?.recipients || '')
}

function statusLabel(status) {
  return status === 'sent' ? 'enviada' : 'pendente'
}

const emailTo = ref('')
const emailSubject = ref('')
const emailBody = ref('')
const busy = ref(false)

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
        <Mail :size="13" /> Comunicação por e-mail
      </p>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Campanhas de E-mail</h1>
      <p class="mt-1 text-sm text-slate-500">Campanhas registradas para {{ activeAccount.name }}.</p>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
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

      <section class="space-y-5">
        <div class="surface p-5">
          <h3 class="text-[13px] font-bold text-slate-800">Sobre o envio real</h3>
          <p class="mt-3 text-[11px] leading-relaxed text-slate-500">
            Para disparar e-mails de verdade, configure um provedor (SendGrid, Mailgun, Resend) e adicione a chave no servidor.
            Por enquanto a campanha é registrada no banco com status <b>pending</b>, pronta para integração com o provider.
          </p>
          <div class="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-700">
            Nenhuma chave de e-mail está configurada atualmente.
          </div>
        </div>

        <div class="surface p-5">
          <div class="mb-4 flex items-center justify-between">
            <h3 class="text-[13px] font-bold text-slate-800">Campanhas registradas</h3>
            <button class="btn-ghost !py-1.5 !text-[11px]" @click="loadEmailCampaigns">
              <RefreshCw :size="13" /> Atualizar
            </button>
          </div>
          <div v-if="state.emailCampaigns.length" class="divide-y divide-slate-100">
            <div v-for="c in state.emailCampaigns" :key="c.id" class="flex items-center gap-3 py-3">
              <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Clock3 :size="14" /></span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[12px] font-semibold text-slate-700">{{ c.subject || '(sem assunto)' }}</p>
                <p class="truncate text-[10px] text-slate-400">{{ recipientsText(c) }} · {{ formatDate(c.created_at) }}</p>
              </div>
              <span class="chip" :class="c.status === 'sent' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ statusLabel(c.status) }}</span>
            </div>
          </div>
          <p v-else class="py-6 text-center text-[11px] text-slate-400">Nenhuma campanha registrada ainda.</p>
        </div>
      </section>
    </div>
  </div>
</template>
