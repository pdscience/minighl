<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import {
  CalendarDays, Star, Link2, ExternalLink, Loader2, CheckCircle2, AlertCircle,
  RefreshCw, LogOut, MapPin, Send, MessageSquareHeart, PlugZap, Copy, Building2,
} from 'lucide-vue-next'
import { useStore } from '../store'

const {
  state, activeAccount, toast,
  openGoogleAuth, refreshGoogleStatus, disconnectGoogle,
  loadGoogleLocations, selectGoogleLocation, loadGoogleReviews, replyGoogleReview,
  createCalendarEvent, makeReviewLink, sendReviewLink,
} = useStore()

const busy = reactive({ status: false, disconnect: false, locations: false, reviews: false })
const replies = reactive({})
const reviewPhone = ref('')

const google = computed(() => state.google)
const selectedLocation = computed(() => activeAccount.value?.google || {})
const bridgeReady = computed(() => Boolean(state.integrations.whatsapp.bridgeUrl))

function tomorrowAt9() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(9, 0, 0, 0)
  return date.toISOString()
}

async function refreshStatus() {
  busy.status = true
  try {
    await refreshGoogleStatus()
    if (state.google.connected) {
      await loadLocations()
      if (selectedLocation.value.locationName) await refreshReviews()
    }
  } finally {
    busy.status = false
  }
}

async function loadLocations() {
  busy.locations = true
  try { await loadGoogleLocations() } finally { busy.locations = false }
}

async function refreshReviews() {
  busy.reviews = true
  try { await loadGoogleReviews() } finally { busy.reviews = false }
}

async function disconnect() {
  busy.disconnect = true
  try { await disconnectGoogle() } finally { busy.disconnect = false }
}

function locationKey(location) {
  return location.reviewLocation || location.name || ''
}

function onLocationChange(event) {
  const key = event.target.value
  const location = state.google.locations.find((item) => locationKey(item) === key)
  if (location) {
    selectGoogleLocation({
      name: location.name,
      reviewLocation: locationKey(location),
      title: location.title,
      placeId: location.metadata?.placeId || '',
    })
  }
}

async function createTestEvent() {
  const event = await createCalendarEvent({
    title: `Teste de integração - ${activeAccount.value?.name || ''}`,
    description: 'Evento criado pelo mini-ghl para validar a conexão com o Google Agenda.',
    start: tomorrowAt9(),
  })
  if (event?.htmlLink) window.open(event.htmlLink, '_blank', 'noopener')
}

function openReviewLink() {
  window.open(makeReviewLink(), '_blank', 'noopener')
}

async function copyReviewLink() {
  const link = makeReviewLink()
  try {
    await navigator.clipboard.writeText(link)
    toast('Link de avaliação copiado')
  } catch {
    toast(link, 'warning')
  }
}

async function sendReview() {
  await sendReviewLink(reviewPhone.value)
}

async function submitReply(review) {
  const comment = (replies[review.id] || '').trim()
  if (!comment) return
  const result = await replyGoogleReview(review.id, comment)
  if (result.ok) replies[review.id] = ''
}

onMounted(() => {
  if (bridgeReady.value) refreshStatus()
})
</script>

<template>
  <div class="space-y-5">
    <section class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div class="flex items-center gap-3">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600"><PlugZap :size="19" /></span>
          <div>
            <h2 class="text-[14px] font-bold text-slate-900">Google Agenda & Meu Negócio</h2>
            <p class="text-[11px] text-slate-500">Conecte sua conta Google para criar eventos e acompanhar avaliações</p>
          </div>
        </div>
        <span class="chip" :class="google.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
          <component :is="google.connected ? CheckCircle2 : AlertCircle" :size="13" />
          {{ google.connected ? 'Conectado' : 'Não conectado' }}
        </span>
      </div>

      <div class="space-y-4 p-5 sm:p-6">
        <div v-if="!bridgeReady" class="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-[12px] text-slate-600">
          O bridge local não está configurado. Rode <code class="font-bold">npm run bridge</code> e configure a URL do bridge em Integrações.
        </div>

        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
            <div class="flex items-center gap-3">
              <span class="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-600"><CalendarDays :size="18" /></span>
              <div>
                <p class="text-[12px] font-bold text-slate-800">{{ google.connected ? 'Conta Google conectada' : 'Nenhuma conta conectada' }}</p>
                <p class="text-[11px] text-slate-400">{{ google.email || 'Autorize o acesso ao Google Agenda e ao Meu Negócio' }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button class="btn-ghost !py-2 !text-[11px]" :disabled="busy.status" @click="refreshStatus">
                <component :is="busy.status ? Loader2 : RefreshCw" :size="14" :class="busy.status && 'animate-spin'" /> Atualizar
              </button>
              <button v-if="google.connected" class="btn-ghost !py-2 !text-[11px]" :disabled="busy.disconnect" @click="disconnect">
                <component :is="busy.disconnect ? Loader2 : LogOut" :size="14" :class="busy.disconnect && 'animate-spin'" /> Desconectar
              </button>
              <button v-else class="btn-brand !py-2 !text-[11px]" @click="openGoogleAuth">
                <Link2 :size="14" /> Conectar Google
              </button>
            </div>
          </div>

          <p v-if="google.error" class="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-[11px] text-slate-600">{{ google.error }}</p>

          <div v-if="google.connected" class="rounded-xl border border-slate-200 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <MapPin :size="16" class="text-brand" />
                <p class="text-[12px] font-bold text-slate-800">Local no Google Meu Negócio</p>
              </div>
              <button class="btn-ghost !py-1.5 !text-[11px]" :disabled="busy.locations" @click="loadLocations">
                <component :is="busy.locations ? Loader2 : RefreshCw" :size="13" :class="busy.locations && 'animate-spin'" /> Carregar locais
              </button>
            </div>
            <select
              class="field mt-3 !text-[12px]"
              :value="selectedLocation.locationName || ''"
              @change="onLocationChange"
            >
              <option value="">{{ selectedLocation.locationTitle || 'Selecione um local' }}</option>
              <option v-for="loc in google.locations" :key="locationKey(loc)" :value="locationKey(loc)">{{ loc.title }}</option>
            </select>
            <p v-if="selectedLocation.placeId" class="mt-2 flex items-center gap-1 text-[10px] text-slate-400">
              <Building2 :size="12" /> place_id: {{ selectedLocation.placeId }}
            </p>
            <p v-else class="mt-2 text-[10px] text-slate-400">Selecione um local para gerar o link real de avaliação.</p>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-xl border border-slate-200 p-4">
              <p class="flex items-center gap-1.5 text-[12px] font-bold text-slate-800"><CalendarDays :size="14" class="text-brand" /> Google Agenda</p>
              <p class="mt-1 text-[10px] leading-relaxed text-slate-400">Crie um evento de teste para amanhã às 09:00 na sua agenda principal.</p>
              <button class="btn-brand mt-3 w-full !py-2 !text-[11px]" :disabled="!google.connected" @click="createTestEvent">
                <CalendarDays :size="14" /> Criar evento de teste
              </button>
            </div>

            <div class="rounded-xl border border-slate-200 p-4">
              <p class="flex items-center gap-1.5 text-[12px] font-bold text-slate-800"><Star :size="14" class="text-amber-500" /> Link de avaliação</p>
              <p class="mt-1 text-[10px] leading-relaxed text-slate-400">Envie o convite de avaliação real para o cliente via WhatsApp.</p>
              <div class="mt-3 flex gap-2">
                <input v-model="reviewPhone" class="field !text-[11px]" placeholder="Telefone do cliente" />
                <button class="btn-ghost shrink-0 !px-2.5" title="Copiar link" @click="copyReviewLink"><Copy :size="14" /></button>
                <button class="btn-ghost shrink-0 !px-2.5" title="Abrir link" @click="openReviewLink"><ExternalLink :size="14" /></button>
                <button class="btn-brand shrink-0 !px-2.5" title="Enviar" @click="sendReview"><Send :size="14" /></button>
              </div>
            </div>
          </div>

          <div v-if="google.connected" class="rounded-xl border border-slate-200 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <MessageSquareHeart :size="16" class="text-brand" />
                <p class="text-[12px] font-bold text-slate-800">Avaliações do Google</p>
                <span v-if="google.reviewStats.count" class="chip bg-amber-50 text-amber-700">
                  <Star :size="11" /> {{ google.reviewStats.average }} · {{ google.reviewStats.count }}
                </span>
              </div>
              <button class="btn-ghost !py-1.5 !text-[11px]" :disabled="busy.reviews || !selectedLocation.locationName" @click="refreshReviews">
                <component :is="busy.reviews ? Loader2 : RefreshCw" :size="13" :class="busy.reviews && 'animate-spin'" /> Atualizar avaliações
              </button>
            </div>

            <p v-if="!selectedLocation.locationName" class="mt-3 text-[11px] text-slate-400">Selecione um local acima para ver as avaliações.</p>
            <p v-else-if="!google.reviews.length" class="mt-3 text-[11px] text-slate-400">Nenhuma avaliação carregada ainda.</p>

            <div v-else class="mt-3 space-y-3">
              <div v-for="review in google.reviews" :key="review.id || review.name" class="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                <div class="flex items-center justify-between">
                  <p class="text-[12px] font-semibold text-slate-700">{{ review.author || review.reviewer?.displayName || 'Cliente' }}</p>
                  <span class="flex items-center gap-0.5 text-amber-500">
                    <Star v-for="n in 5" :key="n" :size="11" :fill="n <= Number(review.rating) ? 'currentColor' : 'none'" />
                  </span>
                </div>
                <p class="mt-1 text-[11px] leading-relaxed text-slate-500">{{ review.comment }}</p>
                <p v-if="review.reply" class="mt-2 rounded-lg bg-emerald-50/50 p-2 text-[10px] text-slate-500">
                  <span class="font-bold">Resposta:</span> {{ review.reply }}
                </p>
                <div v-else class="mt-2 flex gap-2">
                  <input v-model="replies[review.id]" class="field !text-[11px]" placeholder="Responder avaliação..." />
                  <button class="btn-brand shrink-0 !px-3 !py-2 !text-[11px]" @click="submitReply(review)"><Send :size="13" /></button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>
