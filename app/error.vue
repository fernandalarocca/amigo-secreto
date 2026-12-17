<script setup lang="ts">
import { AlertTriangle, ArrowLeft, Home } from 'lucide-vue-next'

const props = defineProps<{
  error: {
    statusCode?: number
    statusMessage?: string
    message?: string
  }
}>()

const isNotFound = computed(() => props.error?.statusCode === 404)
const title = computed(() =>
  isNotFound.value ? 'Página não encontrada' : 'Ops! Algo inesperado aconteceu',
)
const description = computed(
  () =>
    props.error?.statusMessage ||
    (isNotFound.value
      ? 'O endereço ou link que você acessou não existe, expirou ou foi removido pelo organizador.'
      : 'Não foi possível concluir sua solicitação neste momento. Tente novamente em instantes.'),
)

function handleGoHome() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="flex min-h-screen flex-col bg-[#FFF8E7] text-[#1F2937]">
    <UiAppNavbar />
    <main class="flex flex-1 items-center justify-center px-4 py-16">
      <div class="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-xl">
        <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-[#B91C1C]">
          <AlertTriangle class="h-8 w-8" />
        </div>
        <p class="mt-4 text-xs font-bold tracking-widest text-[#B91C1C] uppercase">
          Erro {{ error?.statusCode || 500 }}
        </p>
        <h1 class="font-display mt-2 text-2xl font-bold text-[#1F2937] sm:text-3xl">
          {{ title }}
        </h1>
        <p class="mt-3 text-sm leading-relaxed text-stone-600">
          {{ description }}
        </p>
        <div class="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#DC2626]"
            @click="handleGoHome"
          >
            <Home class="h-4 w-4" />
            Voltar ao início
          </button>
          <NuxtLink
            to="/criar"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-[#1F2937] transition hover:bg-stone-50"
          >
            <ArrowLeft class="h-4 w-4" />
            Criar novo Amigo Secreto
          </NuxtLink>
        </div>
      </div>
    </main>
    <UiAppFooter />
  </div>
</template>
