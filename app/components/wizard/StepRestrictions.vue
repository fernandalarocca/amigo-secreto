<script setup lang="ts">
import { ref, watch } from 'vue'
import { AlertCircle, ArrowLeftRight, CheckCircle2, Plus, ShieldAlert, Trash2 } from 'lucide-vue-next'
import type { WizardParticipant } from './StepParticipants.vue'

export interface WizardRestriction {
  id: string
  giverKey: string
  receiverKey: string
  reciprocal: boolean
}

const props = defineProps<{
  participants: WizardParticipant[]
  feasibility: { feasible: boolean; reason?: string }
  checkingFeasibility: boolean
}>()

const restrictions = defineModel<WizardRestriction[]>({ required: true })

const giverKey = ref('')
const receiverKey = ref('')
const reciprocal = ref(true)
const localError = ref('')

watch(
  () => props.participants,
  (list) => {
    const keys = new Set(list.map((p) => p.clientKey))
    restrictions.value = restrictions.value.filter(
      (r) => keys.has(r.giverKey) && keys.has(r.receiverKey),
    )
    if (!keys.has(giverKey.value)) giverKey.value = ''
    if (!keys.has(receiverKey.value)) receiverKey.value = ''
  },
  { deep: true },
)

function participantName(key: string): string {
  return props.participants.find((p) => p.clientKey === key)?.name || 'Participante'
}

function addRestriction() {
  localError.value = ''
  if (!giverKey.value || !receiverKey.value) {
    localError.value = 'Selecione os dois participantes para criar a restrição.'
    return
  }
  if (giverKey.value === receiverKey.value) {
    localError.value = 'Ninguém pode tirar a si mesmo por padrão.'
    return
  }

  const alreadyExists = restrictions.value.some(
    (r) =>
      (r.giverKey === giverKey.value && r.receiverKey === receiverKey.value) ||
      (r.reciprocal && r.giverKey === receiverKey.value && r.receiverKey === giverKey.value),
  )
  if (alreadyExists) {
    localError.value = 'Esta restrição já foi adicionada.'
    return
  }

  restrictions.value = [
    ...restrictions.value,
    {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      giverKey: giverKey.value,
      receiverKey: receiverKey.value,
      reciprocal: reciprocal.value,
    },
  ]

  giverKey.value = ''
  receiverKey.value = ''
}

function removeRestriction(id: string) {
  restrictions.value = restrictions.value.filter((r) => r.id !== id)
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="font-display text-2xl font-bold text-[#1F2937]">Restrições do sorteio</h2>
      <p class="mt-1 text-sm text-stone-600">
        Etapa opcional. Defina quem <strong>não pode</strong> tirar quem (por exemplo, casais ou familiares próximos).
      </p>
    </div>

    <!-- Feasibility status banner -->
    <div
      class="flex items-start gap-3 rounded-2xl border p-4"
      :class="
        feasibility.feasible
          ? 'border-emerald-200 bg-emerald-50/70 text-[#14532D]'
          : 'border-red-300 bg-red-50 text-[#B91C1C]'
      "
    >
      <CheckCircle2 v-if="feasibility.feasible" class="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
      <AlertCircle v-else class="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
      <div class="text-sm">
        <p class="font-bold">
          {{
            checkingFeasibility
              ? 'Verificando combinação...'
              : feasibility.feasible
                ? 'Combinação válida para o sorteio!'
                : 'Combinação impossível detectada'
          }}
        </p>
        <p v-if="!feasibility.feasible && feasibility.reason" class="mt-1 text-xs leading-relaxed">
          {{ feasibility.reason }} Remova ou ajuste alguma restrição abaixo para continuar.
        </p>
        <p v-else class="mt-0.5 text-xs opacity-90">
          O algoritmo garante que todas as restrições cadastradas sejam respeitadas.
        </p>
      </div>
    </div>

    <!-- Add restriction form -->
    <div class="rounded-2xl border border-stone-200 bg-[#FFF8E7]/45 p-4 sm:p-5">
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label for="rest-giver" class="mb-1 block text-xs font-bold text-[#1F2937]">
            Quem sorteia
          </label>
          <select
            id="rest-giver"
            v-model="giverKey"
            class="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
          >
            <option value="">Selecione um participante...</option>
            <option v-for="p in participants" :key="p.clientKey" :value="p.clientKey">
              {{ p.name }}
            </option>
          </select>
        </div>

        <div>
          <label for="rest-receiver" class="mb-1 block text-xs font-bold text-[#1F2937]">
            Não pode tirar
          </label>
          <select
            id="rest-receiver"
            v-model="receiverKey"
            class="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#B91C1C] focus:outline-none"
          >
            <option value="">Selecione um participante...</option>
            <option
              v-for="p in participants"
              :key="p.clientKey"
              :value="p.clientKey"
              :disabled="p.clientKey === giverKey"
            >
              {{ p.name }}
            </option>
          </select>
        </div>
      </div>

      <div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label class="flex items-center gap-2 text-xs font-medium text-stone-700">
          <input v-model="reciprocal" type="checkbox" class="rounded accent-[#14532D]" >
          <ArrowLeftRight class="h-3.5 w-3.5 text-stone-500" />
          <span>Restrição recíproca (ambos não podem se sortear)</span>
        </label>

        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#16A34A]"
          @click="addRestriction"
        >
          <Plus class="h-4 w-4" />
          Adicionar restrição
        </button>
      </div>

      <p v-if="localError" class="mt-2 text-xs font-semibold text-[#B91C1C]">{{ localError }}</p>
    </div>

    <!-- Restrictions list -->
    <div v-if="restrictions.length === 0" class="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
      <ShieldAlert class="mx-auto h-7 w-7 text-stone-300" />
      <p class="mt-2 text-sm font-semibold text-stone-700">Nenhuma restrição configurada</p>
      <p class="mt-0.5 text-xs text-stone-500">
        Todos os participantes poderão tirar qualquer outro colega (exceto a si mesmos).
      </p>
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="r in restrictions"
        :key="r.id"
        class="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-bold text-[#1F2937]">{{ participantName(r.giverKey) }}</span>
          <span class="rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-[#B91C1C]">
            {{ r.reciprocal ? 'não tira nem é tirado por' : 'não pode tirar' }}
          </span>
          <span class="font-bold text-[#1F2937]">{{ participantName(r.receiverKey) }}</span>
        </div>
        <button
          type="button"
          class="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-[#B91C1C]"
          aria-label="Remover restrição"
          @click="removeRestriction(r.id)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </li>
    </ul>
  </div>
</template>
