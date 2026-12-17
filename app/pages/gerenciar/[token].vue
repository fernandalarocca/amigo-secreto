<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  EVENT_THEMES,
  EVENT_THEME_LABELS,
  type EventDashboardDTO,
  type EventTheme,
  type MessageStatus,
} from '#shared/types/domain'
import { formatDateBR, formatGiftRange } from '#shared/utils/formatters'
import { COUNTRY_DIAL_CODES, formatBrazilianPhone } from '#shared/utils/phone'
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-vue-next'
import { useToast } from '~/composables/useToast'

useHead({
  title: 'Painel do Organizador — Amigo Secreto',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ],
})

const route = useRoute()
const router = useRouter()
const toast = useToast()

const token = computed(() => String(route.params.token || ''))

const {
  data: dashboard,
  pending,
  error,
  refresh,
} = await useFetch<EventDashboardDTO>(() => `/api/events/${encodeURIComponent(token.value)}`)

const busyAction = ref(false)
const showEditEvent = ref(false)
const showAddParticipant = ref(false)
const confirmAction = ref<'cancel' | 'delete' | 'draw' | null>(null)
const removeTarget = ref<{ id: string; name: string } | null>(null)

const editForm = reactive({
  name: '',
  organizerName: '',
  eventDate: '',
  eventTime: '',
  location: '',
  minGiftValue: '',
  maxGiftValue: '',
  customMessage: '',
  theme: 'natal' as EventTheme,
})

const newParticipant = reactive({
  name: '',
  countryCode: '+55',
  phone: '',
  whatsappConsent: true,
})

function openEditModal() {
  if (!dashboard.value) return
  const ev = dashboard.value.event
  editForm.name = ev.name
  editForm.organizerName = ev.organizerName
  editForm.eventDate = ev.eventDate || ''
  editForm.eventTime = ev.eventTime || ''
  editForm.location = ev.location || ''
  editForm.minGiftValue = ev.minGiftValue !== null ? String(ev.minGiftValue) : ''
  editForm.maxGiftValue = ev.maxGiftValue !== null ? String(ev.maxGiftValue) : ''
  editForm.customMessage = ev.customMessage || ''
  editForm.theme = ev.theme
  showEditEvent.value = true
}

function handleNewPhoneTyping(e: Event) {
  const target = e.target as HTMLInputElement
  newParticipant.phone =
    newParticipant.countryCode === '+55' ? formatBrazilianPhone(target.value) : target.value
}

async function copyManagementLink() {
  if (!import.meta.client) return
  const url = `${window.location.origin}/gerenciar/${token.value}`
  await navigator.clipboard.writeText(url)
  toast.success('Link de gerenciamento copiado!')
}

async function copyRevealLink(url: string, participantName: string) {
  if (!import.meta.client) return
  await navigator.clipboard.writeText(url)
  toast.success(`Link de ${participantName} copiado!`, 'Envie apenas para essa pessoa.')
}

async function saveEventEdits() {
  busyAction.value = true
  try {
    const updated = await $fetch<EventDashboardDTO>(
      `/api/events/${encodeURIComponent(token.value)}`,
      {
        method: 'PATCH',
        body: {
          action: 'update_event',
          payload: {
            name: editForm.name,
            organizerName: editForm.organizerName,
            eventDate: editForm.eventDate || null,
            eventTime: editForm.eventTime || null,
            location: editForm.location || null,
            minGiftValue: editForm.minGiftValue !== '' ? Number(editForm.minGiftValue) : null,
            maxGiftValue: editForm.maxGiftValue !== '' ? Number(editForm.maxGiftValue) : null,
            customMessage: editForm.customMessage || null,
            theme: editForm.theme,
          },
        },
      },
    )
    dashboard.value = updated
    showEditEvent.value = false
    toast.success('Evento atualizado com sucesso!')
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Erro ao salvar alterações', msg || 'Verifique os campos informados.')
  } finally {
    busyAction.value = false
  }
}

async function addParticipant() {
  busyAction.value = true
  try {
    const updated = await $fetch<EventDashboardDTO>(
      `/api/events/${encodeURIComponent(token.value)}`,
      {
        method: 'PATCH',
        body: {
          action: 'add_participant',
          payload: {
            name: newParticipant.name,
            countryCode: newParticipant.countryCode,
            phone: newParticipant.phone,
            whatsappConsent: newParticipant.whatsappConsent,
            isOrganizer: false,
          },
        },
      },
    )
    dashboard.value = updated
    newParticipant.name = ''
    newParticipant.phone = ''
    showAddParticipant.value = false
    toast.success('Participante adicionado!')
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Não foi possível adicionar', msg || 'Verifique nome, telefone e consentimento.')
  } finally {
    busyAction.value = false
  }
}

async function confirmRemoveParticipant() {
  if (!removeTarget.value) return
  busyAction.value = true
  try {
    const updated = await $fetch<EventDashboardDTO>(
      `/api/events/${encodeURIComponent(token.value)}`,
      {
        method: 'PATCH',
        body: {
          action: 'remove_participant',
          payload: { participantId: removeTarget.value.id },
        },
      },
    )
    dashboard.value = updated
    removeTarget.value = null
    toast.success('Participante removido.')
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Erro ao remover participante', msg || 'Tente novamente.')
  } finally {
    busyAction.value = false
  }
}

async function resendFailedMessages(participantIds?: string[]) {
  busyAction.value = true
  try {
    const res = await $fetch<{
      summary: { dispatched: number; failed: number }
      dashboard: EventDashboardDTO
    }>(`/api/events/${encodeURIComponent(token.value)}/messages/send`, {
      method: 'POST',
      body: participantIds ? { participantIds } : {},
    })
    dashboard.value = res.dashboard
    if (res.summary.dispatched > 0 && res.summary.failed === 0) {
      toast.success(`${res.summary.dispatched} mensagem(ns) enviada(s) com sucesso!`)
    } else if (res.summary.failed > 0) {
      toast.warning(
        'Reenvio parcial',
        `${res.summary.dispatched} enviada(s) e ${res.summary.failed} ainda com falha.`,
      )
    } else {
      toast.info('Nenhuma mensagem pendente ou com falha para reenviar.')
    }
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Falha ao reenviar mensagens', msg || 'Tente novamente em instantes.')
  } finally {
    busyAction.value = false
  }
}

async function confirmManualSend(participantId: string, name: string) {
  busyAction.value = true
  try {
    const updated = await $fetch<EventDashboardDTO>(
      `/api/events/${encodeURIComponent(token.value)}/messages/${encodeURIComponent(participantId)}/manual-confirm`,
      { method: 'POST' },
    )
    dashboard.value = updated
    toast.success(`Envio manual de ${name} confirmado!`)
  } catch {
    toast.error('Erro ao confirmar envio manual.')
  } finally {
    busyAction.value = false
  }
}

async function handleConfirmModal() {
  if (!confirmAction.value) return
  busyAction.value = true
  try {
    if (confirmAction.value === 'draw') {
      await $fetch(`/api/events/${encodeURIComponent(token.value)}/draw`, {
        method: 'POST',
        body: { idempotencyKey: `draw-${Date.now()}` },
      })
      confirmAction.value = null
      await router.push(`/sorteio-concluido/${encodeURIComponent(token.value)}`)
      return
    }

    if (confirmAction.value === 'cancel') {
      const res = await $fetch<{ dashboard: EventDashboardDTO }>(
        `/api/events/${encodeURIComponent(token.value)}?mode=cancel`,
        { method: 'DELETE' },
      )
      dashboard.value = res.dashboard
      confirmAction.value = null
      toast.info('Evento cancelado.')
      return
    }

    if (confirmAction.value === 'delete') {
      await $fetch(`/api/events/${encodeURIComponent(token.value)}`, {
        method: 'DELETE',
      })
      confirmAction.value = null
      toast.success('Evento e todos os dados foram excluídos permanentemente.')
      await router.push('/')
    }
  } catch (err: unknown) {
    const errObj = err as { data?: { message?: string; statusMessage?: string } }
    const msg = errObj?.data?.message || errObj?.data?.statusMessage
    toast.error('Não foi possível concluir a ação', msg || 'Tente novamente.')
  } finally {
    busyAction.value = false
  }
}

function statusBadgeInfo(status: MessageStatus | null) {
  switch (status) {
    case 'read':
      return { label: 'Lida', classes: 'bg-emerald-100 text-[#14532D]' }
    case 'delivered':
      return { label: 'Entregue', classes: 'bg-emerald-100 text-[#14532D]' }
    case 'sent':
      return { label: 'Enviada', classes: 'bg-sky-100 text-sky-900' }
    case 'manual_sent':
      return { label: 'Enviada manualmente', classes: 'bg-emerald-100 text-[#14532D]' }
    case 'manual_pending':
      return { label: 'Aguardando envio manual', classes: 'bg-amber-100 text-amber-900' }
    case 'failed':
      return { label: 'Falha no envio', classes: 'bg-red-100 text-[#B91C1C]' }
    case 'queued':
    case 'pending':
      return { label: 'Pendente', classes: 'bg-amber-100 text-amber-900' }
    default:
      return { label: 'Aguardando sorteio', classes: 'bg-stone-100 text-stone-600' }
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />

    <main class="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <UiSkeletonCard v-if="pending" />

      <div
        v-else-if="error || !dashboard"
        class="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-md"
      >
        <AlertTriangle class="mx-auto h-10 w-10 text-[#B91C1C]" />
        <h1 class="font-display mt-3 text-2xl font-bold text-[#1F2937]">
          Link de gerenciamento inválido ou expirado
        </h1>
        <p class="mt-2 text-sm text-stone-600">
          Este evento não foi encontrado, já expirou ou foi excluído permanentemente.
        </p>
        <NuxtLink
          to="/criar"
          class="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-bold text-white"
        >
          Criar novo Amigo Secreto
        </NuxtLink>
      </div>

      <div v-else class="space-y-6">
        <!-- Privacy Warning Banner -->
        <div class="flex items-start gap-3 rounded-2xl border border-amber-300 bg-white p-4 text-xs leading-relaxed text-stone-700 shadow-2xs">
          <ShieldAlert class="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
          <div>
            <p class="font-bold text-[#1F2937]">
              Link privado de gerenciamento • Sigilo preservado
            </p>
            <p class="mt-0.5">
              Qualquer pessoa com acesso a este link poderá administrar o evento. Por padrão, os
              pares sorteados permanecem ocultos para que você também possa participar sem estragar
              a surpresa.
            </p>
          </div>
        </div>

        <!-- Event Header Card -->
        <section class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded-full px-3 py-1 text-xs font-bold uppercase"
                  :class="
                    dashboard.event.status === 'drawn'
                      ? 'bg-emerald-100 text-[#14532D]'
                      : dashboard.event.status === 'cancelled'
                        ? 'bg-red-100 text-[#B91C1C]'
                        : 'bg-amber-100 text-amber-900'
                  "
                >
                  {{
                    dashboard.event.status === 'drawn'
                      ? 'Sorteio realizado'
                      : dashboard.event.status === 'cancelled'
                        ? 'Evento cancelado'
                        : 'Rascunho (não sorteado)'
                  }}
                </span>
                <span class="rounded-full bg-[#FFF8E7] px-3 py-1 text-xs font-semibold text-stone-700">
                  {{ EVENT_THEME_LABELS[dashboard.event.theme] }}
                </span>
              </div>

              <h1 class="font-display mt-3 text-2xl font-bold text-[#1F2937] sm:text-3xl">
                {{ dashboard.event.name }}
              </h1>
              <p class="mt-1 text-sm text-stone-600">
                Organizado por <strong>{{ dashboard.event.organizerName }}</strong>
              </p>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#1F2937] transition hover:bg-stone-50"
                @click="copyManagementLink"
              >
                <Copy class="h-4 w-4 text-[#B91C1C]" />
                Copiar link
              </button>

              <button
                v-if="dashboard.event.status === 'draft'"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#1F2937] transition hover:bg-stone-50"
                @click="openEditModal"
              >
                <Edit3 class="h-4 w-4" />
                Editar evento
              </button>

              <button
                v-if="dashboard.event.status === 'draft'"
                type="button"
                :disabled="dashboard.participants.length < 3 || busyAction"
                class="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#16A34A] disabled:opacity-50"
                @click="confirmAction = 'draw'"
              >
                <Sparkles class="h-4 w-4 text-[#D4AF37]" />
                Realizar sorteio
              </button>

              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                @click="refresh()"
              >
                <RefreshCw class="h-3.5 w-3.5" />
                Atualizar
              </button>
            </div>
          </div>

          <div class="mt-5 grid gap-3 border-t border-stone-100 pt-5 text-xs text-stone-600 sm:grid-cols-3">
            <div>
              <span class="font-bold text-stone-500 uppercase">Data da revelação:</span>
              <p class="mt-0.5 text-sm font-semibold text-[#1F2937]">
                {{ formatDateBR(dashboard.event.eventDate, dashboard.event.eventTime) || 'A combinar' }}
              </p>
            </div>
            <div>
              <span class="font-bold text-stone-500 uppercase">Local:</span>
              <p class="mt-0.5 text-sm font-semibold text-[#1F2937]">
                {{ dashboard.event.location || 'A definir' }}
              </p>
            </div>
            <div>
              <span class="font-bold text-stone-500 uppercase">Valor do presente:</span>
              <p class="mt-0.5 text-sm font-semibold text-[#1F2937]">
                {{ formatGiftRange(dashboard.event.minGiftValue, dashboard.event.maxGiftValue) || 'Livre' }}
              </p>
            </div>
          </div>
        </section>

        <!-- Edit Event Inline Card -->
        <section
          v-if="showEditEvent && dashboard.event.status === 'draft'"
          class="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm"
        >
          <h2 class="text-lg font-bold text-[#1F2937]">Editar informações do evento</h2>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Nome do evento</label>
              <input v-model="editForm.name" type="text" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Organizador</label>
              <input v-model="editForm.organizerName" type="text" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Data</label>
              <input v-model="editForm.eventDate" type="date" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Horário</label>
              <input v-model="editForm.eventTime" type="time" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Local</label>
              <input v-model="editForm.location" type="text" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Valor mínimo (R$)</label>
              <input v-model="editForm.minGiftValue" type="number" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div>
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Valor máximo (R$)</label>
              <input v-model="editForm.maxGiftValue" type="number" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" >
            </div>
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-bold text-[#1F2937]">Tema</label>
              <select v-model="editForm.theme" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm">
                <option v-for="t in EVENT_THEMES" :key="t" :value="t">
                  {{ EVENT_THEME_LABELS[t] }}
                </option>
              </select>
            </div>
          </div>
          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700"
              @click="showEditEvent = false"
            >
              Cancelar
            </button>
            <button
              type="button"
              :disabled="busyAction"
              class="rounded-xl bg-[#14532D] px-4 py-2 text-xs font-bold text-white"
              @click="saveEventEdits"
            >
              Salvar alterações
            </button>
          </div>
        </section>

        <!-- Messaging Stats (shown after draw) -->
        <section v-if="dashboard.event.status === 'drawn'" class="space-y-4">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div class="rounded-2xl border border-stone-200 bg-white p-4">
              <p class="text-xs font-semibold text-stone-500">Participantes</p>
              <p class="mt-1 text-2xl font-bold text-[#1F2937]">{{ dashboard.stats.total }}</p>
            </div>
            <div class="rounded-2xl border border-stone-200 bg-white p-4">
              <p class="text-xs font-semibold text-stone-500">Enviadas</p>
              <p class="mt-1 text-2xl font-bold text-sky-700">{{ dashboard.stats.sent }}</p>
            </div>
            <div class="rounded-2xl border border-stone-200 bg-white p-4">
              <p class="text-xs font-semibold text-stone-500">Entregues</p>
              <p class="mt-1 text-2xl font-bold text-[#16A34A]">{{ dashboard.stats.delivered }}</p>
            </div>
            <div class="rounded-2xl border border-stone-200 bg-white p-4">
              <p class="text-xs font-semibold text-stone-500">Pendentes</p>
              <p class="mt-1 text-2xl font-bold text-amber-600">
                {{ dashboard.stats.pending + dashboard.stats.manualPending }}
              </p>
            </div>
            <div class="col-span-2 rounded-2xl border border-stone-200 bg-white p-4 sm:col-span-1">
              <p class="text-xs font-semibold text-stone-500">Com falha</p>
              <p class="mt-1 text-2xl font-bold text-[#B91C1C]">{{ dashboard.stats.failed }}</p>
            </div>
          </div>

          <!-- Manual mode explicit alert -->
          <div
            v-if="dashboard.messagingMode === 'manual_wa_me'"
            class="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950"
          >
            <Clock class="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p class="font-bold">Modo de envio manual pelo WhatsApp (não automático)</p>
              <p class="mt-0.5">
                A API oficial do WhatsApp Business não está configurada neste servidor. Clique em
                <strong>Enviar via WhatsApp</strong> ao lado de cada participante para abrir a
                mensagem pré-preenchida com o link exclusivo (o nome do amigo sorteado
                <strong>não aparece</strong> na prévia!) e depois confirme manualmente o envio.
              </p>
            </div>
          </div>

          <!-- Re-send failed action bar -->
          <div
            v-if="
              dashboard.messagingMode !== 'manual_wa_me' &&
              (dashboard.stats.failed > 0 || dashboard.stats.pending > 0)
            "
            class="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center"
          >
            <p class="text-xs font-semibold text-[#B91C1C]">
              Existem mensagens pendentes ou com falha. Reenviar não altera nem refaz o sorteio.
            </p>
            <button
              type="button"
              :disabled="busyAction"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#DC2626] disabled:opacity-50"
              @click="resendFailedMessages()"
            >
              <Send class="h-3.5 w-3.5" />
              Reenviar pendentes/falhas
            </button>
          </div>
        </section>

        <!-- Participants Management & Status List -->
        <section class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 class="flex items-center gap-2 text-lg font-bold text-[#1F2937]">
              <Users class="h-5 w-5 text-[#14532D]" />
              Participantes ({{ dashboard.participants.length }})
            </h2>

            <button
              v-if="dashboard.event.status === 'draft'"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#DC2626]"
              @click="showAddParticipant = !showAddParticipant"
            >
              <Plus class="h-4 w-4" />
              Adicionar participante
            </button>
          </div>

          <!-- Inline add participant before draw -->
          <div
            v-if="showAddParticipant && dashboard.event.status === 'draft'"
            class="mt-4 rounded-2xl border border-stone-200 bg-[#FFF8E7]/50 p-4"
          >
            <div class="grid gap-3 sm:grid-cols-3">
              <input
                v-model="newParticipant.name"
                type="text"
                placeholder="Nome completo ou apelido"
                class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
              <select
                v-model="newParticipant.countryCode"
                class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option v-for="c in COUNTRY_DIAL_CODES" :key="c.code" :value="c.code">
                  {{ c.label }}
                </option>
              </select>
              <input
                :value="newParticipant.phone"
                type="tel"
                placeholder="(11) 99999-9999"
                class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                @input="handleNewPhoneTyping"
              >
            </div>
            <div class="mt-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <label class="flex items-center gap-2 text-xs text-stone-700">
                <input v-model="newParticipant.whatsappConsent" type="checkbox" class="rounded accent-[#14532D]" >
                <span>Autorizou recebimento pelo WhatsApp</span>
              </label>
              <button
                type="button"
                :disabled="busyAction"
                class="rounded-xl bg-[#14532D] px-4 py-2 text-xs font-bold text-white"
                @click="addParticipant"
              >
                Salvar participante
              </button>
            </div>
          </div>

          <ul class="mt-5 divide-y divide-stone-100">
            <li
              v-for="p in dashboard.participants"
              :key="p.id"
              class="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
            >
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-[#1F2937]">{{ p.name }}</span>
                  <span
                    class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    :class="statusBadgeInfo(p.messageStatus).classes"
                  >
                    {{ statusBadgeInfo(p.messageStatus).label }}
                  </span>
                </div>
                <p class="mt-0.5 text-xs text-stone-500">
                  {{ p.phoneMasked }}
                  <span v-if="p.messageError" class="ml-2 font-medium text-[#B91C1C]">
                    • {{ p.messageError }}
                  </span>
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <!-- Pre-draw remove -->
                <button
                  v-if="dashboard.event.status === 'draft'"
                  type="button"
                  :disabled="dashboard.participants.length <= 3"
                  class="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-red-50 disabled:opacity-40"
                  @click="removeTarget = { id: p.id, name: p.name }"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                  Remover
                </button>

                <!-- Post-draw actions (no pairing revealed!) -->
                <template v-if="dashboard.event.status === 'drawn'">
                  <a
                    v-if="dashboard.messagingMode === 'manual_wa_me' && p.manualWaMeUrl"
                    :href="p.manualWaMeUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    <MessageCircle class="h-3.5 w-3.5" />
                    Enviar via WhatsApp
                    <ExternalLink class="h-3 w-3" />
                  </a>

                  <button
                    v-if="
                      dashboard.messagingMode === 'manual_wa_me' &&
                      p.messageStatus !== 'manual_sent'
                    "
                    type="button"
                    :disabled="busyAction"
                    class="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                    @click="confirmManualSend(p.id, p.name)"
                  >
                    <CheckCircle2 class="h-3.5 w-3.5" />
                    Confirmar envio
                  </button>

                  <button
                    v-if="
                      dashboard.messagingMode !== 'manual_wa_me' &&
                      (p.messageStatus === 'failed' || p.messageStatus === 'pending')
                    "
                    type="button"
                    :disabled="busyAction"
                    class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-red-100"
                    @click="resendFailedMessages([p.id])"
                  >
                    <Send class="h-3.5 w-3.5" />
                    Reenviar
                  </button>

                  <button
                    v-if="p.revealUrl"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    @click="copyRevealLink(p.revealUrl, p.name)"
                  >
                    <Copy class="h-3.5 w-3.5" />
                    Copiar link individual
                  </button>
                </template>
              </div>
            </li>
          </ul>

          <div class="mt-6 flex items-center gap-2 rounded-xl bg-stone-50 px-4 py-3 text-xs text-stone-600">
            <Lock class="h-4 w-4 shrink-0 text-[#14532D]" />
            <span>
              Os resultados individuais ficam criptografados e protegidos por tokens exclusivos; este painel nunca exibe quem tirou quem.
            </span>
          </div>
        </section>

        <!-- Danger Zone: Cancel / Delete Event -->
        <section class="rounded-3xl border border-red-200 bg-white p-6 shadow-sm">
          <h2 class="text-base font-bold text-[#1F2937]">Gerenciamento avançado e privacidade</h2>
          <p class="mt-1 text-xs text-stone-600">
            Você pode cancelar o evento ou excluir todos os dados permanentemente (LGPD).
          </p>
          <div class="mt-4 flex flex-wrap gap-3">
            <button
              v-if="dashboard.event.status !== 'cancelled'"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
              @click="confirmAction = 'cancel'"
            >
              <Ban class="h-4 w-4" />
              Cancelar evento
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#DC2626]"
              @click="confirmAction = 'delete'"
            >
              <Trash2 class="h-4 w-4" />
              Excluir evento e dados
            </button>
          </div>
        </section>
      </div>
    </main>

    <UiConfirmModal
      :open="confirmAction !== null"
      :title="
        confirmAction === 'draw'
          ? 'Realizar sorteio agora?'
          : confirmAction === 'cancel'
            ? 'Cancelar evento?'
            : 'Excluir evento permanentemente?'
      "
      :description="
        confirmAction === 'draw'
          ? 'Após o sorteio, os pares serão definitivos e as mensagens individuais serão preparadas para envio.'
          : confirmAction === 'cancel'
            ? 'Ao cancelar, o sorteio e as páginas de revelação ficarão indisponíveis.'
            : 'Todos os participantes, restrições, resultados e logs de mensagens serão removidos imediatamente e sem possibilidade de recuperação.'
      "
      :confirm-label="
        confirmAction === 'draw'
          ? 'Realizar sorteio'
          : confirmAction === 'cancel'
            ? 'Confirmar cancelamento'
            : 'Excluir permanentemente'
      "
      :danger="confirmAction !== 'draw'"
      :loading="busyAction"
      @cancel="confirmAction = null"
      @confirm="handleConfirmModal"
    />

    <UiConfirmModal
      :open="removeTarget !== null"
      title="Remover participante?"
      :description="`Deseja remover ${removeTarget?.name || ''} deste Amigo Secreto?`"
      confirm-label="Remover"
      :danger="true"
      :loading="busyAction"
      @cancel="removeTarget = null"
      @confirm="confirmRemoveParticipant"
    />

    <UiAppFooter />
  </div>
</template>
