<script setup>
import { ref, onMounted } from 'vue'
import {
  RefreshCw, Star, Upload, FileSpreadsheet, Sparkles, Play, Send,
  MessageSquareHeart, CalendarCheck2, ShieldCheck, ExternalLink, Link2,
  Check, Users, Loader2, ChevronRight, Building2, PlugZap,
} from 'lucide-vue-next'
import { useStore } from '../store'

const {
  state, activeAccount, loadSampleList, startReactivation, toast, makeReviewLink, sendReviewLink,
  openGoogleAuth, refreshGoogleStatus, loadGoogleReviews,
} = useStore()

const reviewPhone = ref('')
const reviewsBusy = ref(false)

async function refreshReviews() {
  reviewsBusy.value = true
  try { await loadGoogleReviews() } finally { reviewsBusy.value = false }
}

onMounted(async () => {
  if (!state.integrations.whatsapp.bridgeUrl) return
  await refreshGoogleStatus()
  if (activeAccount.value?.google?.locationName) await refreshReviews()
})

function openReviewLink() {
  window.open(makeReviewLink(), '_blank', 'noopener')
}

async function sendReview() {
  await sendReviewLink(reviewPhone.value)
}
const fileInput = ref(null)

function onFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  activeAccount.value.reactivation.fileName = file.name
  toast(`${file.name} pronta para o disparo`)
}

function saveGoogle() {
  activeAccount.value.google.saved = true
  toast('Configuração do Google Meu Negócio salva')
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-brand"><RefreshCw :size="13" /> Motor de receita</p>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">Reativação & Google</h1>
        <p class="mt-1 text-sm text-slate-500">Recupere clientes antigos e transforme atendimentos em avaliações.</p>
      </div>
      <div class="flex rounded-xl border border-slate-200 bg-white p-1">
        <button v-for="t in [{ id: 'reactivation', label: 'Reativação', icon: RefreshCw }, { id: 'google', label: 'Avaliações Google', icon: Star }]" :key="t.id"
          class="flex items-center gap-2 rounded-lg px-3.5 py-2 text-[12px] font-bold transition"
          :class="state.reactivationTab === t.id ? 'text-white' : 'text-slate-500 hover:bg-slate-50'"
          :style="state.reactivationTab === t.id ? { background: 'var(--brand)' } : {}"
          @click="state.reactivationTab = t.id">
          <component :is="t.icon" :size="15" /> {{ t.label }}
        </button>
      </div>
    </div>

    <template v-if="state.reactivationTab === 'reactivation'">
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <section class="surface p-5 xl:col-span-3">
          <div class="mb-5 flex items-center gap-2.5">
            <span class="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><Upload :size="18" /></span>
            <div>
              <h2 class="text-[14px] font-bold text-slate-900">Lista de clientes inativos</h2>
              <p class="text-[11px] text-slate-400">Importe sua base para o disparo inteligente</p>
            </div>
          </div>

          <div class="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-7 text-center transition hover:border-[var(--brand)]">
            <div class="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-slate-400 shadow-sm"><FileSpreadsheet :size="22" /></div>
            <p class="mt-3 text-[13px] font-semibold text-slate-700">{{ activeAccount.reactivation.fileName || 'Nenhuma lista carregada' }}</p>
            <p class="mt-1 text-[11px] text-slate-400">CSV com nome, telefone e última visita</p>
            <div class="mt-4 flex flex-wrap justify-center gap-2">
              <button class="btn-ghost !py-2 !text-[11px]" @click="fileInput.click()"><Upload :size="14" /> Escolher arquivo</button>
              <button class="btn-brand !py-2 !text-[11px]" @click="loadSampleList"><Users :size="14" /> Carregar lista exemplo (15)</button>
            </div>
            <input ref="fileInput" type="file" accept=".csv,.txt" class="hidden" @change="onFile" />
          </div>

          <div class="mt-5">
            <label class="label">Campanha de reativação</label>
            <select v-model="activeAccount.reactivation.campaign" class="field">
              <option v-for="c in ['Retorno Limpeza 6 Meses', 'Revisão Pós-Tratamento', 'Clareamento em Promoção', 'Check-up Anual', 'Retorno de Exames', 'Campanha de Vacinação', 'Revisão 6 Meses', 'Troca de Óleo em Dia', 'Retorno Pós-Serviço']" :key="c">{{ c }}</option>
            </select>
          </div>

          <div class="mt-4">
            <div class="mb-1.5 flex items-center justify-between">
              <label class="label !mb-0">Mensagem humanizada da IA</label>
              <span class="flex items-center gap-1 text-[10px] font-semibold text-brand"><Sparkles :size="11" /> Variáveis: {nome}</span>
            </div>
            <textarea v-model="activeAccount.reactivation.message" rows="5" class="field resize-none !text-[12px] leading-relaxed"></textarea>
          </div>

          <button class="btn-brand mt-5 w-full !py-3" :disabled="activeAccount.reactivation.running" @click="startReactivation">
            <component :is="activeAccount.reactivation.running ? Loader2 : Play" :size="16" :class="activeAccount.reactivation.running && 'animate-spin'" />
            {{ activeAccount.reactivation.running ? 'Disparo em andamento...' : 'Iniciar Disparo Inteligente' }}
          </button>
        </section>

        <section class="space-y-5 xl:col-span-2">
          <div class="surface p-5">
            <h3 class="text-[13px] font-bold text-slate-900">Progresso do disparo</h3>
            <div class="mt-4 flex items-end justify-between">
              <span class="text-[32px] font-extrabold leading-none text-slate-900">{{ activeAccount.reactivation.progress }}<span class="text-lg text-slate-400">%</span></span>
              <span class="chip bg-brand-soft text-brand">{{ activeAccount.reactivation.running ? 'Enviando...' : activeAccount.reactivation.progress === 100 ? 'Concluído' : 'Pronto' }}</span>
            </div>
            <div class="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div class="relative h-full rounded-full transition-all duration-200" :style="{ width: activeAccount.reactivation.progress + '%', background: 'var(--brand)' }">
                <div v-if="activeAccount.reactivation.running" class="absolute inset-0 animate-shimmer rounded-full progress-stripes"></div>
              </div>
            </div>

            <div class="mt-5 grid grid-cols-3 gap-2">
              <div v-for="c in [
                { label: 'Enviados', value: activeAccount.reactivation.sent, icon: Send, tone: 'bg-sky-50 text-sky-600' },
                { label: 'Responderam', value: activeAccount.reactivation.replies, icon: MessageSquareHeart, tone: 'bg-emerald-50 text-emerald-600' },
                { label: 'Reagendados', value: activeAccount.reactivation.booked, icon: CalendarCheck2, tone: 'bg-violet-50 text-violet-600' },
              ]" :key="c.label" class="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-center">
                <span class="mx-auto grid h-8 w-8 place-items-center rounded-lg" :class="c.tone"><component :is="c.icon" :size="15" /></span>
                <p class="mt-2 text-[20px] font-extrabold text-slate-800">{{ c.value }}</p>
                <p class="text-[10px] font-semibold text-slate-400">{{ c.label }}</p>
              </div>
            </div>
          </div>

          <div class="surface overflow-hidden">
            <div class="bg-slate-900 px-5 py-4 text-white">
              <p class="flex items-center gap-2 text-[12px] font-bold"><Sparkles :size="15" /> Prévia da mensagem</p>
              <p class="mt-1 text-[10px] text-slate-400">Enviada via WhatsApp com tom humanizado</p>
            </div>
            <div class="p-5">
              <div class="message-bubble rounded-tr-sm bg-brand-soft text-slate-700">{{ activeAccount.reactivation.message.replace('{nome}', 'Ana Paula') }}</div>
              <p class="mt-4 flex items-center gap-1.5 text-[10px] text-slate-400"><Check :size="12" class="text-emerald-500" /> Envio escalonado para evitar bloqueios</p>
            </div>
          </div>
        </section>
      </div>
    </template>

    <template v-else>
      <div class="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div class="flex items-center gap-3">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600"><PlugZap :size="18" /></span>
          <div>
            <p class="text-[12px] font-bold text-slate-800">{{ state.google.connected ? 'Google conectado' : 'Google não conectado' }}</p>
            <p class="text-[11px] text-slate-400">{{ state.google.email || 'Conecte para enviar o link real de avaliação e ler as avaliações' }}</p>
          </div>
        </div>
        <button class="btn-brand !py-2 !text-[11px]" @click="openGoogleAuth">
          <Link2 :size="14" /> {{ state.google.connected ? 'Reconectar' : 'Conectar Google' }}
        </button>
      </div>

      <div class="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <section class="surface p-5 xl:col-span-3">
          <div class="mb-5 flex items-center gap-2.5">
            <span class="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Star :size="18" /></span>
            <div>
              <h2 class="text-[14px] font-bold text-slate-900">Google Meu Negócio</h2>
              <p class="text-[11px] text-slate-400">Peça avaliações no momento certo</p>
            </div>
          </div>

          <label class="label">Link do perfil da empresa</label>
          <div class="relative">
            <Link2 :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input v-model="activeAccount.google.url" class="field !pl-10 !text-[12px]" placeholder="https://www.google.com/maps/place/..." />
          </div>
          <a :href="activeAccount.google.url" target="_blank" rel="noopener" class="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline">
            Validar perfil <ExternalLink :size="11" />
          </a>

          <label class="label mt-5">Atraso após conclusão do atendimento</label>
          <div class="grid grid-cols-3 gap-2">
            <button v-for="d in ['1h', '2h', '24h']" :key="d"
              class="rounded-xl border px-3 py-2.5 text-[12px] font-bold transition"
              :class="activeAccount.google.delay === d ? 'border-[var(--brand)] bg-brand-soft text-brand' : 'border-slate-200 text-slate-500 hover:bg-slate-50'"
              @click="activeAccount.google.delay = d; activeAccount.google.saved = false">
              {{ d }}
            </button>
          </div>

          <div class="mt-5 flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div class="flex items-start gap-3">
              <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><ShieldCheck :size="18" /></span>
              <div>
                <p class="text-[12px] font-bold text-slate-800">Filtro de Proteção</p>
                <p class="mt-0.5 text-[11px] leading-relaxed text-slate-500">Notas abaixo de 4 estrelas são direcionadas para um formulário interno, sem postar no Google.</p>
              </div>
            </div>
            <button class="relative h-6 w-11 shrink-0 rounded-full transition" :class="activeAccount.google.protection ? 'bg-[var(--brand)]' : 'bg-slate-300'" @click="activeAccount.google.protection = !activeAccount.google.protection; activeAccount.google.saved = false">
              <span class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" :class="activeAccount.google.protection ? 'left-5' : 'left-0.5'"></span>
            </button>
          </div>

          <button class="btn-brand mt-5 w-full !py-3" @click="saveGoogle"><Check :size="16" /> Salvar configuração</button>

          <div class="mt-5 rounded-xl border border-brand bg-brand-soft p-4">
            <p class="flex items-center gap-1.5 text-[12px] font-bold text-slate-800"><Star :size="14" class="text-brand" /> Pedir avaliação real</p>
            <p class="mt-1 text-[10px] leading-relaxed text-slate-500">Envie o link do seu perfil no Google para o cliente avaliar de verdade.</p>
            <div class="mt-3 flex gap-2">
              <input v-model="reviewPhone" class="field !text-[12px]" placeholder="Telefone do cliente (opcional)" />
              <button class="btn-ghost shrink-0" @click="openReviewLink" title="Abrir link"><ExternalLink :size="14" /></button>
              <button class="btn-brand shrink-0" @click="sendReview"><Send :size="14" /> Enviar</button>
            </div>
          </div>
        </section>

        <section class="space-y-5 xl:col-span-2">
          <div class="surface p-5">
            <h3 class="text-[13px] font-bold text-slate-900">Jornada da avaliação</h3>
            <div class="mt-4 space-y-3">
              <div v-for="(s, i) in [
                { icon: Check, t: 'Atendimento concluído', d: 'Gatilho disparado no funil' },
                { icon: RefreshCw, t: `Aguardando ${activeAccount.google.delay}`, d: 'Tempo de experiência real' },
                { icon: MessageSquareHeart, t: 'Convite enviado', d: 'Link direto para avaliação' },
                { icon: ShieldCheck, t: activeAccount.google.protection ? 'Notas < 4 filtradas' : 'Todas as notas publicadas', d: activeAccount.google.protection ? 'Feedback interno protegido' : 'Filtro desativado' },
              ]" :key="i" class="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-brand shadow-sm"><component :is="s.icon" :size="15" /></span>
                <div class="min-w-0 flex-1">
                  <p class="text-[12px] font-semibold text-slate-700">{{ s.t }}</p>
                  <p class="text-[10px] text-slate-400">{{ s.d }}</p>
                </div>
                <span class="text-[10px] font-bold text-slate-300">0{{ i + 1 }}</span>
              </div>
            </div>
          </div>
          <div class="surface p-5">
            <div class="flex items-center justify-between">
              <h3 class="text-[13px] font-bold text-slate-900">Avaliações reais</h3>
              <button class="btn-ghost !py-1.5 !text-[11px]" :disabled="reviewsBusy || !activeAccount.google?.locationName" @click="refreshReviews">
                <component :is="reviewsBusy ? Loader2 : RefreshCw" :size="13" :class="reviewsBusy && 'animate-spin'" />
              </button>
            </div>
            <p v-if="!state.google.connected" class="mt-2 text-[11px] text-slate-400">Conecte o Google para carregar as avaliações.</p>
            <p v-else-if="!activeAccount.google?.locationName" class="mt-2 text-[11px] text-slate-400">Selecione o local em Configurações → Google.</p>
            <p v-else-if="!state.google.reviews.length" class="mt-2 text-[11px] text-slate-400">Nenhuma avaliação carregada.</p>
            <div v-else class="mt-3 space-y-2">
              <div v-for="review in state.google.reviews.slice(0, 5)" :key="review.id" class="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                <div class="flex items-center justify-between">
                  <p class="text-[11px] font-semibold text-slate-700">{{ review.author }}</p>
                  <span class="flex items-center gap-0.5 text-amber-500">
                    <Star v-for="n in 5" :key="n" :size="10" :fill="n <= review.rating ? 'currentColor' : 'none'" />
                  </span>
                </div>
                <p v-if="review.comment" class="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-500">{{ review.comment }}</p>
              </div>
            </div>
          </div>

          <div class="surface flex items-center gap-3 p-5">
            <Building2 :size="20" class="text-brand" />
            <p class="flex-1 text-[11px] leading-relaxed text-slate-500">Status: <span class="font-bold text-emerald-600">{{ activeAccount.google.saved ? 'Configurado' : 'Alterações pendentes' }}</span> · {{ activeAccount.name }}</p>
            <ChevronRight :size="15" class="text-slate-300" />
          </div>
        </section>
      </div>
    </template>
  </div>
</template>
