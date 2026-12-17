<script setup lang="ts">
import { computed } from 'vue'
import { EVENT_THEME_LABELS } from '#shared/types/domain'
import { formatDateBR, formatGiftRange } from '#shared/utils/formatters'
import { formatPhoneDisplay } from '#shared/utils/phone'
import { Calendar, Gift, MapPin, MessageCircle, ShieldCheck, Users } from 'lucide-vue-next'
import type { WizardEventForm } from './StepEventInfo.vue'
import type { WizardParticipant } from './StepParticipants.vue'
import type { WizardRestriction } from './StepRestrictions.vue'

const props = defineProps<{
  eventForm: WizardEventForm
  participants: WizardParticipant[]
  restrictions: WizardRestriction[]
}>()

const confirmed = defineModel<boolean>('confirmed', { required: true })

const formattedDate = computed(() =>
  formatDateBR(props.eventForm.eventDate || null, props.eventForm.eventTime || null),
)

const giftRange = computed(() => {
  const min = props.eventForm.minGiftValue !== '' ? Number(props.eventForm.minGiftValue) : null
  const max = props.eventForm.maxGiftValue !== '' ? Number(props.eventForm.maxGiftValue) : null
  return formatGiftRange(min, max)
})

function participantName(key: string): string {
  return props.participants.find((p) => p.clientKey === key)?.name || 'Participante'
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="font-display text-2xl font-bold text-[#1F2937]">Revisão e confirmação</h2>
      <p class="mt-1 text-sm text-stone-600">
        Confira todos os detalhes antes de realizar o sorteio. Após confirmado, o resultado não poderá ser alterado individualmente.
      </p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <div class="rounded-2xl border border-stone-200 bg-[#FFF8E7]/50 p-4">
        <p class="text-xs font-bold tracking-wider text-stone-500 uppercase">Evento</p>
        <p class="mt-1 text-base font-bold text-[#1F2937]">{{ eventForm.name }}</p>
        <p class="mt-1 text-xs text-stone-600">
          Organizador: <strong>{{ eventForm.organizerName }}</strong> • Tema:
          {{ EVENT_THEME_LABELS[eventForm.theme] }}
        </p>
      </div>

      <div class="rounded-2xl border border-stone-200 bg-[#FFF8E7]/50 p-4">
        <p class="text-xs font-bold tracking-wider text-stone-500 uppercase">
          Data, local e presente
        </p>
        <ul class="mt-1.5 space-y-1 text-xs text-stone-700">
          <li class="flex items-center gap-1.5">
            <Calendar class="h-3.5 w-3.5 text-[#B91C1C]" />
            <span>{{ formattedDate || 'Data a combinar' }}</span>
          </li>
          <li class="flex items-center gap-1.5">
            <MapPin class="h-3.5 w-3.5 text-[#14532D]" />
            <span>{{ eventForm.location || 'Local a definir' }}</span>
          </li>
          <li class="flex items-center gap-1.5">
            <Gift class="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>{{ giftRange || 'Valor livre' }}</span>
          </li>
        </ul>
      </div>
    </div>

    <div class="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <div class="flex items-center justify-between">
        <h3 class="flex items-center gap-2 text-sm font-bold text-[#1F2937]">
          <Users class="h-4 w-4 text-[#14532D]" />
          Participantes ({{ participants.length }})
        </h3>
        <span class="flex items-center gap-1 text-xs font-semibold text-[#14532D]">
          <MessageCircle class="h-3.5 w-3.5" />
          Envio individual via WhatsApp
        </span>
      </div>
      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <div
          v-for="p in participants"
          :key="p.clientKey"
          class="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-xs"
        >
          <span class="font-semibold text-[#1F2937]">{{ p.name }}</span>
          <span class="text-stone-500">{{ formatPhoneDisplay(p.phoneE164) }}</span>
        </div>
      </div>
    </div>

    <div v-if="restrictions.length > 0" class="rounded-2xl border border-stone-200 bg-white p-4">
      <h3 class="text-sm font-bold text-[#1F2937]">
        Restrições configuradas ({{ restrictions.length }})
      </h3>
      <ul class="mt-2 space-y-1 text-xs text-stone-700">
        <li v-for="r in restrictions" :key="r.id">
          • <strong>{{ participantName(r.giverKey) }}</strong>
          {{ r.reciprocal ? 'não tira nem é tirado por' : 'não pode tirar' }}
          <strong>{{ participantName(r.receiverKey) }}</strong>
        </li>
      </ul>
    </div>

    <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
      <label class="flex cursor-pointer items-start gap-3">
        <input
          v-model="confirmed"
          type="checkbox"
          class="mt-1 h-4 w-4 rounded accent-[#14532D]"
        >
        <span class="text-sm leading-relaxed text-[#1F2937]">
          <strong class="flex items-center gap-1.5 text-[#14532D]">
            <ShieldCheck class="h-4 w-4" />
            Confirmação do organizador
          </strong>
          Confirmo que todos os dados estão corretos, que os participantes autorizaram receber o
          resultado via WhatsApp e estou ciente de que após o sorteio os pares são definitivos.
        </span>
      </label>
    </div>
  </div>
</template>
