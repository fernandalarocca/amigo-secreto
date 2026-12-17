<script setup lang="ts">
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-vue-next'
import { useToast } from '~/composables/useToast'

const { toasts, remove } = useToast()

const variantStyles = {
  success: 'border-emerald-200 bg-white text-[#1F2937]',
  error: 'border-red-200 bg-white text-[#1F2937]',
  warning: 'border-amber-200 bg-white text-[#1F2937]',
  info: 'border-stone-200 bg-white text-[#1F2937]',
} as const

const iconColor = {
  success: 'text-[#16A34A]',
  error: 'text-[#B91C1C]',
  warning: 'text-[#D4AF37]',
  info: 'text-[#14532D]',
} as const
</script>

<template>
  <div
    aria-live="polite"
    aria-atomic="true"
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="translate-y-2 opacity-0"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        role="status"
        class="pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-lg"
        :class="variantStyles[toast.variant]"
      >
        <CheckCircle2
          v-if="toast.variant === 'success'"
          class="mt-0.5 h-5 w-5 shrink-0"
          :class="iconColor.success"
        />
        <AlertCircle
          v-else-if="toast.variant === 'error'"
          class="mt-0.5 h-5 w-5 shrink-0"
          :class="iconColor.error"
        />
        <AlertTriangle
          v-else-if="toast.variant === 'warning'"
          class="mt-0.5 h-5 w-5 shrink-0"
          :class="iconColor.warning"
        />
        <Info
          v-else
          class="mt-0.5 h-5 w-5 shrink-0"
          :class="iconColor.info"
        />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-[#1F2937]">{{ toast.title }}</p>
          <p v-if="toast.description" class="mt-0.5 text-xs leading-relaxed text-stone-600">
            {{ toast.description }}
          </p>
        </div>
        <button
          type="button"
          class="rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          aria-label="Fechar notificação"
          @click="remove(toast.id)"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
