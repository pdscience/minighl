<script setup>
import { CheckCircle2, AlertTriangle, Zap, Sparkles, X } from 'lucide-vue-next'
import { useStore } from '../store'

const { state } = useStore()

const iconFor = { success: CheckCircle2, warning: AlertTriangle, trigger: Zap, ai: Sparkles }
const toneFor = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  trigger: 'border-violet-200 bg-violet-50 text-violet-700',
  ai: 'border-sky-200 bg-sky-50 text-sky-700',
}
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-4 z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end">
    <TransitionGroup name="toast">
      <div
        v-for="t in state.toasts"
        :key="t.id"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-white/95 p-3.5 shadow-float backdrop-blur animate-toast-in"
        :class="toneFor[t.type] || toneFor.success"
      >
        <div class="mt-0.5 shrink-0 rounded-lg bg-white/70 p-1.5">
          <component :is="iconFor[t.type] || CheckCircle2" :size="16" :stroke-width="2.4" />
        </div>
        <p class="flex-1 text-[13px] font-medium leading-snug">{{ t.text }}</p>
        <button
          class="shrink-0 rounded-md p-1 opacity-50 transition hover:bg-black/5 hover:opacity-100"
          @click="state.toasts.splice(state.toasts.findIndex((x) => x.id === t.id), 1)"
        >
          <X :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-leave-active {
  transition: all .25s ease;
  position: absolute;
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
