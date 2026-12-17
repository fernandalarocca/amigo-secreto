<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { EventDashboardDTO } from '#shared/types/domain'
import { Motion } from 'motion-v'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Plus,
  Send,
  Users,
} from 'lucide-vue-next'
import { useConfetti } from '~/composables/useConfetti'
import { useToast } from '~/composables/useToast'

useHead({
  title: 'Sorteio realizado com sucesso! — Amigo Secreto',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ],
})

const route = useRoute()
const toast = useToast()
const { fireCelebration } = useConfetti()

const token = computed(() => String(route.params.token || ''))

const { data: dashboard, pending, error } = await useFetch<EventDashboardDTO>(
  () => `/api/events/${encodeURIComponent(token.value)}`,
)

const managementLink = computed(() => {
  if (!import.meta.client) return `/gerenciar/${token.value}`
  return `${window.location.origin}/gerenciar/${token.value}`
})

onMounted(() => {
  if (dashboard.value?.event.status === 'drawn') {
    void fireCelebration()
  }
})

async function copyManagementLink() {
  if (!import.meta.client) return
  await navigator.clipboard.writeText(managementLink.value)
  toast.success('Link de gerenciamento copiado!', 'Guarde-o em local seguro e privado.')
}

const progressPercent = computed(() => {
  const stats = dashboard.value?.stats
  if (!stats || stats.total === 0) return 0
  return Math.round((stats.sent / stats.total) * 100)
})
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />

    <main class="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
      <UiSkeletonCard v-if="pending" />

      <div
        v-else-if="error || !dashboard"
        class="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-md"
      >
        <AlertTriangle class="mx-auto h-10 w-10 text-[#B91C1C]" />
        <h1 class="font-display mt-3 text-2xl font-bold text-[#1F2937]">
          Não foi possível carregar o evento
        </h1>
        <p class="mt-2 text-sm text-stone-600">
          O link pode estar incorreto, expirado ou o evento foi removido.
        </p>
        <NuxtLink
          to="/criar"
          class="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-bold text-white"
        >
          Criar novo Amigo Secreto
        </NuxtLink>
      </div>

      <Motion
        v-else
        as="div"
        :initial="{ opacity: 0, y: 16 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ duration: 0.4 }"
        class="rounded-[2rem] border border-amber-200/90 bg-white p-6 text-center shadow-xl sm:p-10"
      >
        <div class="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-100 text-[#16A34A] shadow-inner">
          <CheckCircle2 class="h-11 w-11" />
        </div>

        <span class="mt-4 inline-block rounded-full bg-[#FFF8E7] px-3.5 py-1 text-xs font-bold tracking-wide text-[#14532D] uppercase">
          Etapa 1 concluída: Sorteio gerado
        </span>

        <h1 class="font-display mt-3 text-3xl font-bold text-[#1F2937] sm:text-4xl">
          Sorteio realizado com sucesso!
        </h1>

        <p class="mt-2 text-base font-semibold text-[#B91C1C]">
          {{ dashboard.event.name }}
        </p>

        <div class="mt-6 inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-[#FFF8E7]/60 px-4 py-2 text-sm font-semibold text-[#1F2937]">
          <Users class="h-4 w-4 text-[#14532D]" />
          Total de participantes sorteados: <strong>{{ dashboard.stats.total }}</strong>
        </div>

        <!-- Messaging Status Box (clearly separates draw vs message dispatch) -->
        <div class="mt-7 rounded-2xl border border-stone-200 bg-stone-50/70 p-5 text-left">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="flex items-center gap-2 text-sm font-bold text-[#1F2937]">
              <MessageCircle class="h-4 w-4 text-[#14532D]" />
              Progresso do envio das mensagens
            </h2>
            <span class="text-xs font-bold text-stone-600">
              {{ dashboard.stats.sent }} de {{ dashboard.stats.total }} enviadas ({{ progressPercent }}%)
            </span>
          </div>

          <div class="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
            <div
              class="h-full rounded-full bg-[#16A34A] transition-all duration-500"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>

          <div class="mt-4">
            <p
              v-if="dashboard.messagingMode === 'manual_wa_me'"
              class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"
            >
              <Clock class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Modo manual ativo:</strong> o envio automático via API oficial do WhatsApp não está configurado neste ambiente. Acesse o painel de acompanhamento para enviar os links individuais pelo WhatsApp (<code>wa.me</code>) e confirmar cada entrega.
              </span>
            </p>

            <p
              v-else-if="dashboard.allMessagesCompleted"
              class="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-[#14532D]"
            >
              <Send class="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>
                <strong>Envio concluído!</strong> Todas as {{ dashboard.stats.total }} mensagens foram disparadas com sucesso. Acompanhe a confirmação de entrega e leitura no painel.
              </span>
            </p>

            <p
              v-else
              class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"
            >
              <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Atenção aos envios:</strong> o sorteio está concluído, mas ainda existem
                {{ dashboard.stats.pending + dashboard.stats.manualPending }} envios pendentes e
                {{ dashboard.stats.failed }} com falha. Acompanhe e reenvie no painel do organizador.
              </span>
            </p>
          </div>
        </div>

        <div class="mt-7 rounded-2xl border border-amber-200 bg-[#FFF8E7]/70 p-4 text-left text-xs leading-relaxed text-stone-700">
          <strong class="text-[#1F2937]">Importante:</strong> salve o seu link privado de gerenciamento.
          Ele é a única forma de acompanhar os envios sem precisar de login.
        </div>

        <div class="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <NuxtLink
            :to="`/gerenciar/${encodeURIComponent(token)}`"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#16A34A]"
          >
            Acompanhar envios
            <ArrowRight class="h-4 w-4" />
          </NuxtLink>

          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-bold text-[#1F2937] transition hover:bg-stone-50"
            @click="copyManagementLink"
          >
            <Copy class="h-4 w-4 text-[#B91C1C]" />
            Copiar link de gerenciamento
          </button>

          <NuxtLink
            to="/criar"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-bold text-[#1F2937] transition hover:bg-stone-50"
          >
            <Plus class="h-4 w-4" />
            Criar outro Amigo Secreto
          </NuxtLink>
        </div>
      </Motion>
    </main>

    <UiAppFooter />
  </div>
</template>
