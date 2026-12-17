<script setup lang="ts">
import { EVENT_THEMES, EVENT_THEME_LABELS, type EventTheme } from '#shared/types/domain'
import { Calendar, Clock, Gift, MapPin, MessageSquare, Palette, User } from 'lucide-vue-next'

export interface WizardEventForm {
  name: string
  organizerName: string
  eventDate: string
  eventTime: string
  location: string
  minGiftValue: string
  maxGiftValue: string
  customMessage: string
  theme: EventTheme
}

const model = defineModel<WizardEventForm>({ required: true })

defineProps<{
  errors: Record<string, string>
}>()
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="font-display text-2xl font-bold text-[#1F2937]">Informações do evento</h2>
      <p class="mt-1 text-sm text-stone-600">
        Preencha os dados principais da sua confraternização. Apenas o nome do evento e o seu nome são obrigatórios.
      </p>
    </div>

    <div class="grid gap-5 sm:grid-cols-2">
      <div>
        <label for="event-name" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <Gift class="h-4 w-4 text-[#B91C1C]" />
          Nome do Amigo Secreto <span class="text-[#B91C1C]">*</span>
        </label>
        <input
          id="event-name"
          v-model="model.name"
          type="text"
          maxlength="120"
          placeholder="Ex.: Amigo Secreto da Família Silva"
          class="w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
          :class="errors.name ? 'border-red-400 bg-red-50/40' : 'border-stone-300'"
        >
        <p v-if="errors.name" class="mt-1 text-xs font-medium text-[#B91C1C]">
          {{ errors.name }}
        </p>
      </div>

      <div>
        <label for="organizer-name" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <User class="h-4 w-4 text-[#14532D]" />
          Nome do organizador <span class="text-[#B91C1C]">*</span>
        </label>
        <input
          id="organizer-name"
          v-model="model.organizerName"
          type="text"
          maxlength="100"
          placeholder="Ex.: Ana Paula"
          class="w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
          :class="errors.organizerName ? 'border-red-400 bg-red-50/40' : 'border-stone-300'"
        >
        <p v-if="errors.organizerName" class="mt-1 text-xs font-medium text-[#B91C1C]">
          {{ errors.organizerName }}
        </p>
      </div>

      <div>
        <label for="event-date" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <Calendar class="h-4 w-4 text-stone-500" />
          Data da revelação <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <input
          id="event-date"
          v-model="model.eventDate"
          type="date"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
        >
      </div>

      <div>
        <label for="event-time" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <Clock class="h-4 w-4 text-stone-500" />
          Horário da revelação <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <input
          id="event-time"
          v-model="model.eventTime"
          type="time"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
        >
      </div>

      <div class="sm:col-span-2">
        <label for="event-location" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <MapPin class="h-4 w-4 text-stone-500" />
          Local da revelação <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <input
          id="event-location"
          v-model="model.location"
          type="text"
          maxlength="200"
          placeholder="Ex.: Casa da Vó Maria ou Chamada de vídeo"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
        >
      </div>

      <div>
        <label for="min-gift" class="mb-1.5 block text-sm font-semibold text-[#1F2937]">
          Valor mínimo do presente (R$) <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <input
          id="min-gift"
          v-model="model.minGiftValue"
          type="number"
          min="0"
          step="1"
          placeholder="Ex.: 50"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
        >
      </div>

      <div>
        <label for="max-gift" class="mb-1.5 block text-sm font-semibold text-[#1F2937]">
          Valor máximo do presente (R$) <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <input
          id="max-gift"
          v-model="model.maxGiftValue"
          type="number"
          min="0"
          step="1"
          placeholder="Ex.: 120"
          class="w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
          :class="errors.maxGiftValue ? 'border-red-400 bg-red-50/40' : 'border-stone-300'"
        >
        <p v-if="errors.maxGiftValue" class="mt-1 text-xs font-medium text-[#B91C1C]">
          {{ errors.maxGiftValue }}
        </p>
      </div>

      <div class="sm:col-span-2">
        <span class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <Palette class="h-4 w-4 text-[#D4AF37]" />
          Tema do evento
        </span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="themeKey in EVENT_THEMES"
            :key="themeKey"
            type="button"
            class="rounded-xl border px-3.5 py-2 text-xs font-semibold transition"
            :class="
              model.theme === themeKey
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-xs'
                : 'border-stone-300 bg-white text-stone-700 hover:border-amber-300 hover:bg-[#FFF8E7]'
            "
            @click="model.theme = themeKey"
          >
            {{ EVENT_THEME_LABELS[themeKey] }}
          </button>
        </div>
      </div>

      <div class="sm:col-span-2">
        <label for="custom-message" class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F2937]">
          <MessageSquare class="h-4 w-4 text-stone-500" />
          Mensagem personalizada <span class="text-xs font-normal text-stone-400">(opcional)</span>
        </label>
        <textarea
          id="custom-message"
          v-model="model.customMessage"
          rows="3"
          maxlength="500"
          placeholder="Ex.: Lembrem de colocar dicas de presente no grupo da família!"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#1F2937] transition focus:border-[#B91C1C] focus:outline-none"
        />
        <p class="mt-1 text-right text-xs text-stone-400">
          {{ model.customMessage.length }}/500
        </p>
      </div>
    </div>
  </div>
</template>
