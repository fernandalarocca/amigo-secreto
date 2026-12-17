<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { AlertTriangle, X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    confirmLabel?: string
    cancelLabel?: string
    danger?: boolean
    loading?: boolean
  }>(),
  {
    description: '',
    confirmLabel: 'Confirmar',
    cancelLabel: 'Cancelar',
    danger: false,
    loading: false,
  },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open && !props.loading) {
    emit('cancel')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="'modal-title'"
      @click.self="!loading && emit('cancel')"
    >
      <div class="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div class="flex items-start justify-between gap-4">
          <div class="flex items-center gap-3">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              :class="danger ? 'bg-red-50 text-[#B91C1C]' : 'bg-[#FFF8E7] text-[#14532D]'"
            >
              <AlertTriangle class="h-5 w-5" />
            </div>
            <h2 id="modal-title" class="text-lg font-bold text-[#1F2937]">
              {{ title }}
            </h2>
          </div>
          <button
            type="button"
            class="rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            :disabled="loading"
            aria-label="Fechar janela"
            @click="emit('cancel')"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <p v-if="description" class="mt-3 text-sm leading-relaxed text-stone-600">
          {{ description }}
        </p>

        <slot />

        <div class="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2937] transition hover:bg-stone-50 disabled:opacity-50"
            :disabled="loading"
            @click="emit('cancel')"
          >
            {{ cancelLabel }}
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60"
            :class="
              danger
                ? 'bg-[#B91C1C] hover:bg-[#DC2626]'
                : 'bg-[#14532D] hover:bg-[#16A34A]'
            "
            :disabled="loading"
            @click="emit('confirm')"
          >
            <span v-if="loading" class="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
