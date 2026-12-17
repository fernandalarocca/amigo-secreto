<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  COUNTRY_DIAL_CODES,
  formatBrazilianPhone,
  formatPhoneDisplay,
  normalizePhoneToE164,
} from '#shared/utils/phone'
import {
  AlertTriangle,
  Check,
  Edit3,
  ListPlus,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-vue-next'

export interface WizardParticipant {
  clientKey: string
  name: string
  phoneE164: string
  countryCode: string
  rawPhone: string
  whatsappConsent: boolean
  isOrganizer: boolean
}

const props = defineProps<{
  organizerName: string
}>()

const participants = defineModel<WizardParticipant[]>({ required: true })

const nameInput = ref('')
const countryCodeInput = ref('+55')
const phoneInput = ref('')
const consentInput = ref(true)
const isOrganizerInput = ref(false)
const editingKey = ref<string | null>(null)
const formError = ref('')

const showBatchModal = ref(false)
const batchText = ref('')
const batchConsent = ref(true)
const batchError = ref('')

function handlePhoneTyping(event: Event) {
  const target = event.target as HTMLInputElement
  if (countryCodeInput.value === '+55') {
    phoneInput.value = formatBrazilianPhone(target.value)
  } else {
    phoneInput.value = target.value
  }
}

const duplicateNameKeys = computed(() => {
  const counts = new Map<string, number>()
  for (const p of participants.value) {
    const key = p.name.trim().toLowerCase()
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return new Set(
    Array.from(counts.entries())
      .filter(([, c]) => c > 1)
      .map(([k]) => k),
  )
})

const hasOrganizerIncluded = computed(() => participants.value.some((p) => p.isOrganizer))

function prefillOrganizer() {
  nameInput.value = props.organizerName.trim()
  isOrganizerInput.value = true
  consentInput.value = true
}

function resetForm() {
  nameInput.value = ''
  phoneInput.value = ''
  countryCodeInput.value = '+55'
  consentInput.value = true
  isOrganizerInput.value = false
  editingKey.value = null
  formError.value = ''
}

function saveParticipant() {
  formError.value = ''
  const cleanName = nameInput.value.trim()
  if (cleanName.length < 2) {
    formError.value = 'Informe o nome ou apelido com pelo menos 2 caracteres.'
    return
  }

  const normalized = normalizePhoneToE164(phoneInput.value, countryCodeInput.value)
  if (!normalized) {
    formError.value = 'Número de WhatsApp inválido para o código de país selecionado.'
    return
  }

  if (!consentInput.value) {
    formError.value = 'Confirme a autorização para recebimento da mensagem pelo WhatsApp.'
    return
  }

  const duplicatePhone = participants.value.some(
    (p) => p.phoneE164 === normalized && p.clientKey !== editingKey.value,
  )
  if (duplicatePhone) {
    formError.value = 'Este número de WhatsApp já foi adicionado neste evento.'
    return
  }

  if (editingKey.value) {
    participants.value = participants.value.map((p) =>
      p.clientKey === editingKey.value
        ? {
            ...p,
            name: cleanName,
            phoneE164: normalized,
            countryCode: countryCodeInput.value,
            rawPhone: phoneInput.value,
            whatsappConsent: consentInput.value,
            isOrganizer: isOrganizerInput.value,
          }
        : p,
    )
    resetForm()
    return
  }

  participants.value = [
    ...participants.value,
    {
      clientKey: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      phoneE164: normalized,
      countryCode: countryCodeInput.value,
      rawPhone: phoneInput.value,
      whatsappConsent: consentInput.value,
      isOrganizer: isOrganizerInput.value,
    },
  ]
  resetForm()
}

function startEdit(p: WizardParticipant) {
  editingKey.value = p.clientKey
  nameInput.value = p.name
  countryCodeInput.value = p.countryCode
  phoneInput.value = p.rawPhone || formatPhoneDisplay(p.phoneE164)
  consentInput.value = p.whatsappConsent
  isOrganizerInput.value = p.isOrganizer
  formError.value = ''
}

function removeParticipant(clientKey: string) {
  if (editingKey.value === clientKey) resetForm()
  participants.value = participants.value.filter((p) => p.clientKey !== clientKey)
}

function importBatch() {
  batchError.value = ''
  if (!batchConsent.value) {
    batchError.value = 'Confirme a autorização de envio para os participantes importados.'
    return
  }

  const lines = batchText.value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (lines.length === 0) {
    batchError.value = 'Cole pelo menos uma linha no formato: Nome, (11) 99999-9999'
    return
  }

  const added: WizardParticipant[] = []
  const existingPhones = new Set(participants.value.map((p) => p.phoneE164))
  const errors: string[] = []

  lines.forEach((line, index) => {
    const parts = line.split(/[;,|\t]/).map((s) => s.trim())
    let rawName = parts[0] || ''
    let rawPhone = parts[1] || ''

    if (!rawPhone && line.includes(' - ')) {
      const dashParts = line.split(' - ').map((s) => s.trim())
      rawName = dashParts[0] || ''
      rawPhone = dashParts.slice(1).join(' ')
    }

    if (rawName.length < 2 || !rawPhone) {
      errors.push(`Linha ${index + 1}: use "Nome, Telefone"`)
      return
    }

    const e164 = normalizePhoneToE164(rawPhone, countryCodeInput.value)
    if (!e164) {
      errors.push(`Linha ${index + 1}: telefone inválido (${rawPhone})`)
      return
    }
    if (existingPhones.has(e164)) {
      errors.push(`Linha ${index + 1}: telefone duplicado (${rawPhone})`)
      return
    }

    existingPhones.add(e164)
    added.push({
      clientKey: `p-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      name: rawName,
      phoneE164: e164,
      countryCode: countryCodeInput.value,
      rawPhone,
      whatsappConsent: true,
      isOrganizer: false,
    })
  })

  if (errors.length > 0) {
    batchError.value = errors.slice(0, 3).join(' • ')
    return
  }

  participants.value = [...participants.value, ...added]
  batchText.value = ''
  showBatchModal.value = false
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 class="font-display text-2xl font-bold text-[#1F2937]">Cadastro dos participantes</h2>
        <p class="mt-1 text-sm text-stone-600">
          Adicione pelo menos <strong>3 participantes</strong>. Os números são validados e salvos no formato internacional E.164.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="organizerName.trim() && !hasOrganizerIncluded"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#14532D] transition hover:bg-emerald-100"
          @click="prefillOrganizer"
        >
          <UserPlus class="h-4 w-4" />
          Incluir organizador ({{ organizerName.trim() }})
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-[#1F2937] transition hover:bg-stone-50"
          @click="showBatchModal = !showBatchModal"
        >
          <ListPlus class="h-4 w-4 text-[#B91C1C]" />
          Adicionar vários de uma vez
        </button>
      </div>
    </div>

    <!-- Batch import box -->
    <div
      v-if="showBatchModal"
      class="rounded-2xl border border-amber-200 bg-[#FFF8E7]/70 p-4 sm:p-5"
    >
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-bold text-[#1F2937]">Importação rápida (um por linha)</h3>
        <button
          type="button"
          class="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]"
          @click="showBatchModal = false"
        >
          Fechar
        </button>
      </div>
      <p class="mt-1 text-xs text-stone-600">
        Digite ou cole no formato <code>Nome, (11) 99999-9999</code> (separado por vírgula, ponto e vírgula ou hífen).
      </p>
      <textarea
        v-model="batchText"
        rows="4"
        placeholder="Ana Clara, (11) 99999-1111&#10;Bruno Costa, (11) 98888-2222&#10;Carla Dias, (21) 97777-3333"
        class="mt-3 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
      />
      <label class="mt-3 flex items-start gap-2 text-xs text-stone-700">
        <input v-model="batchConsent" type="checkbox" class="mt-0.5 rounded accent-[#14532D]" >
        <span>Confirmo que todos os participantes listados autorizaram receber o resultado via WhatsApp.</span>
      </label>
      <p v-if="batchError" class="mt-2 text-xs font-semibold text-[#B91C1C]">{{ batchError }}</p>
      <div class="mt-3 flex justify-end">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#16A34A]"
          @click="importBatch"
        >
          <Plus class="h-4 w-4" />
          Importar lista
        </button>
      </div>
    </div>

    <!-- Single add/edit form -->
    <div class="rounded-2xl border border-stone-200 bg-[#FFF8E7]/45 p-4 sm:p-5">
      <div class="grid gap-3 sm:grid-cols-12">
        <div class="sm:col-span-5">
          <label for="participant-name" class="mb-1 block text-xs font-bold text-[#1F2937]">
            Nome completo ou apelido
          </label>
          <input
            id="participant-name"
            v-model="nameInput"
            type="text"
            maxlength="100"
            placeholder="Ex.: Maria Oliveira"
            class="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
            @keydown.enter.prevent="saveParticipant"
          >
        </div>

        <div class="sm:col-span-3">
          <label for="participant-country" class="mb-1 block text-xs font-bold text-[#1F2937]">
            País
          </label>
          <select
            id="participant-country"
            v-model="countryCodeInput"
            class="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
          >
            <option v-for="c in COUNTRY_DIAL_CODES" :key="c.code" :value="c.code">
              {{ c.label }}
            </option>
          </select>
        </div>

        <div class="sm:col-span-4">
          <label for="participant-phone" class="mb-1 block text-xs font-bold text-[#1F2937]">
            Celular com WhatsApp
          </label>
          <input
            id="participant-phone"
            :value="phoneInput"
            type="tel"
            :placeholder="countryCodeInput === '+55' ? '(11) 99999-9999' : 'Número com DDD/área'"
            class="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
            @input="handlePhoneTyping"
            @keydown.enter.prevent="saveParticipant"
          >
        </div>
      </div>

      <div class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="space-y-1.5">
          <label class="flex items-start gap-2 text-xs text-stone-700">
            <input v-model="consentInput" type="checkbox" class="mt-0.5 rounded accent-[#14532D]" >
            <span>Participante autorizou o recebimento do resultado pelo WhatsApp (LGPD).</span>
          </label>
          <label class="flex items-center gap-2 text-xs text-stone-600">
            <input v-model="isOrganizerInput" type="checkbox" class="rounded accent-[#B91C1C]" >
            <span>Este participante é o organizador do evento</span>
          </label>
        </div>

        <div class="flex items-center gap-2 self-end sm:self-center">
          <button
            v-if="editingKey"
            type="button"
            class="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            @click="resetForm"
          >
            Cancelar edição
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#DC2626]"
            @click="saveParticipant"
          >
            <Check v-if="editingKey" class="h-4 w-4" />
            <Plus v-else class="h-4 w-4" />
            {{ editingKey ? 'Salvar alterações' : 'Adicionar participante' }}
          </button>
        </div>
      </div>

      <p v-if="formError" class="mt-2.5 text-xs font-semibold text-[#B91C1C]">
        {{ formError }}
      </p>
    </div>

    <!-- Participants List -->
    <div>
      <div class="mb-3 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Users class="h-4 w-4 text-[#14532D]" />
          <span class="text-sm font-bold text-[#1F2937]">
            Participantes cadastrados ({{ participants.length }})
          </span>
        </div>
        <span
          class="rounded-full px-3 py-1 text-xs font-bold"
          :class="
            participants.length >= 3
              ? 'bg-emerald-100 text-[#14532D]'
              : 'bg-amber-100 text-amber-800'
          "
        >
          {{ participants.length >= 3 ? 'Mínimo atingido' : `Faltam ${3 - participants.length}` }}
        </span>
      </div>

      <div
        v-if="participants.length === 0"
        class="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center"
      >
        <Users class="mx-auto h-8 w-8 text-stone-300" />
        <p class="mt-2 text-sm font-semibold text-stone-700">Nenhum participante adicionado ainda</p>
        <p class="mt-1 text-xs text-stone-500">
          Adicione pelo menos 3 participantes acima para liberar o sorteio.
        </p>
      </div>

      <ul v-else class="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
        <li
          v-for="(p, idx) in participants"
          :key="p.clientKey"
          class="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-bold text-stone-400">#{{ idx + 1 }}</span>
              <span class="font-semibold text-[#1F2937]">{{ p.name }}</span>
              <span
                v-if="p.isOrganizer"
                class="rounded-full bg-[#14532D]/10 px-2 py-0.5 text-[11px] font-bold text-[#14532D]"
              >
                Organizador
              </span>
              <span
                v-if="duplicateNameKeys.has(p.name.trim().toLowerCase())"
                class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                title="Existem participantes com o mesmo nome. Recomendamos adicionar sobrenome ou apelido."
              >
                <AlertTriangle class="h-3 w-3" />
                Nome repetido
              </span>
            </div>
            <p class="mt-0.5 text-xs text-stone-500">
              {{ formatPhoneDisplay(p.phoneE164) }}
              <span class="ml-1 text-stone-400">({{ p.phoneE164 }})</span>
            </p>
          </div>

          <div class="flex items-center gap-1.5 self-end sm:self-center">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
              @click="startEdit(p)"
            >
              <Edit3 class="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-red-50"
              @click="removeParticipant(p.clientKey)"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Remover
            </button>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
