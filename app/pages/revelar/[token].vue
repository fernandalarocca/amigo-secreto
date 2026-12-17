<script setup lang="ts">
import { computed, ref } from 'vue'
import { EVENT_THEME_LABELS, type RevealDataDTO } from '#shared/types/domain'
import { formatDateBR, formatGiftRange } from '#shared/utils/formatters'
import { Motion } from 'motion-v'
import {
  AlertTriangle,
  Calendar,
  Gift,
  Lock,
  MapPin,
  MessageSquare,
  Sparkles,
} from 'lucide-vue-next'
import { useConfetti } from '~/composables/useConfetti'
import { useToast } from '~/composables/useToast'

useHead({
  title: 'Seu Amigo Secreto — Revelação Confidencial',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ],
})

const route = useRoute()
const toast = useToast()
const { fireCelebration } = useConfetti()

const token = computed(() => String(route.params.token || ''))

const {
  data: revealData,
  pending,
  error,
} = await useFetch<RevealDataDTO>(() => `/api/reveal/${encodeURIComponent(token.value)}`)

const revealing = ref(false)
const justOpened = ref(false)

const isRevealed = computed(() => Boolean(revealData.value?.isRevealed && revealData.value?.drawnParticipantName))

async function revealMySecretFriend() {
  if (revealing.value || isRevealed.value) return
  revealing.value = true
  try {
    const res = await $fetch<RevealDataDTO>(`/api/reveal/${encodeURIComponent(token.value)}`, {
      method: 'POST',
    })
    revealData.value = res
    justOpened.value = true
    await fireCelebration()
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Não foi possível revelar', msg || 'Link inválido ou expirado.')
  } finally {
    revealing.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />

    <main class="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
      <UiSkeletonCard v-if="pending" class="w-full" />

      <div
        v-else-if="error || !revealData"
        class="w-full rounded-3xl border border-red-200 bg-white p-8 text-center shadow-lg"
      >
        <AlertTriangle class="mx-auto h-10 w-10 text-[#B91C1C]" />
        <h1 class="font-display mt-3 text-2xl font-bold text-[#1F2937]">
          Link de revelação indisponível
        </h1>
        <p class="mt-2 text-sm text-stone-600">
          {{
            (error as { data?: { statusMessage?: string } } | null)?.data?.statusMessage ||
            'Este link é inválido, expirou ou o evento foi cancelado pelo organizador.'
          }}
        </p>
        <NuxtLink
          to="/"
          class="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-bold text-white"
        >
          Ir para a página inicial
        </NuxtLink>
      </div>

      <Motion
        v-else
        as="section"
        :initial="{ opacity: 0, y: 16 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: 0.4 }"
        class="w-full rounded-[2rem] border border-amber-200/90 bg-white p-6 text-center shadow-xl sm:p-10"
      >
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8E7] px-3.5 py-1 text-xs font-bold tracking-wide text-[#14532D] uppercase">
          <Lock class="h-3.5 w-3.5 text-[#D4AF37]" />
          Resultado confidencial • {{ EVENT_THEME_LABELS[revealData.theme] }}
        </span>

        <h1 class="font-display mt-3 text-2xl font-bold text-[#1F2937] sm:text-3xl">
          {{ revealData.eventName }}
        </h1>
        <p class="mt-1.5 text-base text-stone-600">
          Olá, <strong class="text-[#B91C1C]">{{ revealData.participantName }}</strong>!
        </p>

        <div class="my-4 flex justify-center">
          <UiGiftIllustration :opened="isRevealed" size="md" />
        </div>

        <div v-if="!isRevealed" class="space-y-4">
          <p class="mx-auto max-w-md text-sm text-stone-600">
            Sua caixa de presente está pronta! Certifique-se de que ninguém está olhando para a sua
            tela antes de abrir.
          </p>
          <button
            type="button"
            :disabled="revealing"
            class="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#B91C1C] px-7 py-4 text-base font-bold text-white shadow-lg shadow-red-900/15 transition hover:-translate-y-0.5 hover:bg-[#DC2626] disabled:opacity-60"
            @click="revealMySecretFriend"
          >
            <span
              v-if="revealing"
              class="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"
            />
            <Sparkles v-else class="h-5 w-5 text-[#D4AF37]" />
            {{ revealing ? 'Abrindo presente...' : 'Descobrir meu Amigo Secreto' }}
          </button>
        </div>

        <Motion
          v-else
          as="div"
          :initial="justOpened ? { opacity: 0, scale: 0.9 } : { opacity: 1, scale: 1 }"
          :animate="{ opacity: 1, scale: 1 }"
          :transition="{ duration: 0.4 }"
          class="space-y-5"
        >
          <div class="rounded-3xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#FFF8E7] to-white p-6 shadow-inner">
            <p class="text-xs font-bold tracking-widest text-[#14532D] uppercase">
              Você tirou
            </p>
            <p class="font-display mt-2 text-3xl font-bold text-[#B91C1C] sm:text-4xl">
              {{ revealData.drawnParticipantName }}
            </p>
            <p class="mt-2 text-xs font-medium text-stone-600">
              Guarde esse segredo até o dia da revelação!
            </p>
          </div>

          <div class="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-left text-xs text-stone-700">
            <p class="font-bold text-[#1F2937] uppercase">Detalhes do evento</p>
            <ul class="mt-2.5 space-y-2">
              <li v-if="formatDateBR(revealData.eventDate, revealData.eventTime)" class="flex items-center gap-2">
                <Calendar class="h-4 w-4 shrink-0 text-[#B91C1C]" />
                <span>
                  Data:
                  <strong>{{ formatDateBR(revealData.eventDate, revealData.eventTime) }}</strong>
                </span>
              </li>
              <li v-if="revealData.location" class="flex items-center gap-2">
                <MapPin class="h-4 w-4 shrink-0 text-[#14532D]" />
                <span>
                  Local: <strong>{{ revealData.location }}</strong>
                </span>
              </li>
              <li v-if="formatGiftRange(revealData.minGiftValue, revealData.maxGiftValue)" class="flex items-center gap-2">
                <Gift class="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span>
                  Valor sugerido:
                  <strong>{{ formatGiftRange(revealData.minGiftValue, revealData.maxGiftValue) }}</strong>
                </span>
              </li>
              <li v-if="revealData.customMessage" class="flex items-start gap-2">
                <MessageSquare class="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
                <span>{{ revealData.customMessage }}</span>
              </li>
            </ul>
            <p class="mt-3 text-[11px] text-stone-500">
              Organizador: {{ revealData.organizerName }}
            </p>
          </div>
        </Motion>
      </Motion>
    </main>

    <UiAppFooter />
  </div>
</template>
