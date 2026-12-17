<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { MIN_PARTICIPANTS } from '#shared/schemas/event'
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-vue-next'
import type { WizardEventForm } from '~/components/wizard/StepEventInfo.vue'
import type { WizardParticipant } from '~/components/wizard/StepParticipants.vue'
import type { WizardRestriction } from '~/components/wizard/StepRestrictions.vue'
import { useToast } from '~/composables/useToast'

useHead({
  title: 'Criar Amigo Secreto — Sorteio pelo WhatsApp',
})

const router = useRouter()
const toast = useToast()

const steps = [
  { number: 1, title: 'Evento', subtitle: 'Dados básicos' },
  { number: 2, title: 'Participantes', subtitle: 'Quem vai jogar' },
  { number: 3, title: 'Restrições', subtitle: 'Regras opcionais' },
  { number: 4, title: 'Revisão', subtitle: 'Sortear e enviar' },
]

const currentStep = ref(1)
const step1Errors = ref<Record<string, string>>({})

const eventForm = ref<WizardEventForm>({
  name: '',
  organizerName: '',
  eventDate: '',
  eventTime: '',
  location: '',
  minGiftValue: '',
  maxGiftValue: '',
  customMessage: '',
  theme: 'natal',
})

const participants = ref<WizardParticipant[]>([])
const restrictions = ref<WizardRestriction[]>([])
const reviewConfirmed = ref(false)

const feasibility = ref<{ feasible: boolean; reason?: string }>({ feasible: true })
const checkingFeasibility = ref(false)
const submitting = ref(false)
const drawStatusLabel = ref('')

async function verifyFeasibility() {
  if (participants.value.length < MIN_PARTICIPANTS) {
    feasibility.value = { feasible: false, reason: 'Cadastre pelo menos 3 participantes.' }
    return
  }

  const edges: Array<{ giverId: string; receiverId: string }> = []
  for (const r of restrictions.value) {
    edges.push({ giverId: r.giverKey, receiverId: r.receiverKey })
    if (r.reciprocal) {
      edges.push({ giverId: r.receiverKey, receiverId: r.giverKey })
    }
  }

  checkingFeasibility.value = true
  try {
    const res = await $fetch<{ feasible: boolean; reason?: string }>(
      '/api/events/validate-restrictions',
      {
        method: 'POST',
        body: {
          participantIds: participants.value.map((p) => p.clientKey),
          restrictions: edges,
        },
      },
    )
    feasibility.value = res
  } catch {
    feasibility.value = {
      feasible: false,
      reason: 'Não foi possível validar as restrições no momento.',
    }
  } finally {
    checkingFeasibility.value = false
  }
}

watch(
  [participants, restrictions],
  () => {
    if (currentStep.value >= 3 && participants.value.length >= MIN_PARTICIPANTS) {
      void verifyFeasibility()
    }
  },
  { deep: true },
)

function validateStep1(): boolean {
  const errs: Record<string, string> = {}
  if (eventForm.value.name.trim().length < 2) {
    errs.name = 'Informe o nome do Amigo Secreto (mínimo 2 caracteres).'
  }
  if (eventForm.value.organizerName.trim().length < 2) {
    errs.organizerName = 'Informe o nome do organizador (mínimo 2 caracteres).'
  }
  const minVal = eventForm.value.minGiftValue !== '' ? Number(eventForm.value.minGiftValue) : null
  const maxVal = eventForm.value.maxGiftValue !== '' ? Number(eventForm.value.maxGiftValue) : null
  if (minVal !== null && maxVal !== null && maxVal < minVal) {
    errs.maxGiftValue = 'O valor máximo deve ser maior ou igual ao valor mínimo.'
  }
  step1Errors.value = errs
  return Object.keys(errs).length === 0
}

async function goNext() {
  if (currentStep.value === 1) {
    if (!validateStep1()) {
      toast.error('Revise os campos obrigatórios do evento.')
      return
    }
    currentStep.value = 2
    return
  }

  if (currentStep.value === 2) {
    if (participants.value.length < MIN_PARTICIPANTS) {
      toast.error(`Adicione pelo menos ${MIN_PARTICIPANTS} participantes para continuar.`)
      return
    }
    currentStep.value = 3
    await verifyFeasibility()
    return
  }

  if (currentStep.value === 3) {
    await verifyFeasibility()
    if (!feasibility.value.feasible) {
      toast.error('Ajuste as restrições para que o sorteio tenha uma combinação válida.')
      return
    }
    currentStep.value = 4
  }
}

const canDraw = computed(() => reviewConfirmed.value && !submitting.value && feasibility.value.feasible)

async function handleCreateAndDraw() {
  if (!reviewConfirmed.value) {
    toast.warning('Marque a confirmação do organizador antes de realizar o sorteio.')
    return
  }

  submitting.value = true
  drawStatusLabel.value = 'Criando evento com segurança...'

  try {
    const indexMap = new Map(participants.value.map((p, idx) => [p.clientKey, idx]))
    const created = await $fetch<{ managementToken: string }>('/api/events', {
      method: 'POST',
      body: {
        event: {
          name: eventForm.value.name.trim(),
          organizerName: eventForm.value.organizerName.trim(),
          eventDate: eventForm.value.eventDate || null,
          eventTime: eventForm.value.eventTime || null,
          location: eventForm.value.location.trim() || null,
          minGiftValue:
            eventForm.value.minGiftValue !== '' &&
            eventForm.value.minGiftValue !== null &&
            eventForm.value.minGiftValue !== undefined
              ? Number(eventForm.value.minGiftValue)
              : null,
          maxGiftValue:
            eventForm.value.maxGiftValue !== '' &&
            eventForm.value.maxGiftValue !== null &&
            eventForm.value.maxGiftValue !== undefined
              ? Number(eventForm.value.maxGiftValue)
              : null,
          customMessage: eventForm.value.customMessage.trim() || null,
          theme: eventForm.value.theme,
        },
        participants: participants.value.map((p) => ({
          clientKey: p.clientKey,
          name: p.name,
          phone: p.phoneE164,
          countryCode: p.countryCode,
          whatsappConsent: p.whatsappConsent,
          isOrganizer: p.isOrganizer,
        })),
        restrictions: restrictions.value.map((r) => ({
          giverIndex: indexMap.get(r.giverKey) ?? 0,
          receiverIndex: indexMap.get(r.receiverKey) ?? 0,
          reciprocal: r.reciprocal,
        })),
      },
    })

    drawStatusLabel.value = 'Realizando sorteio e preparando envios...'
    const idempotencyKey = `draw-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

    await $fetch(`/api/events/${encodeURIComponent(created.managementToken)}/draw`, {
      method: 'POST',
      body: { idempotencyKey },
    })

    await router.push(`/sorteio-concluido/${encodeURIComponent(created.managementToken)}`)
  } catch (err: unknown) {
    const fetchErr = err as {
      data?: { message?: string; statusMessage?: string }
      statusMessage?: string
      message?: string
    }
    const message =
      fetchErr?.data?.message ||
      fetchErr?.data?.statusMessage ||
      fetchErr?.statusMessage ||
      'Não foi possível concluir o sorteio. Verifique os dados e tente novamente.'
    toast.error('Erro ao realizar sorteio', message)
  } finally {
    submitting.value = false
    drawStatusLabel.value = ''
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />

    <main class="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <div class="mb-6">
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 transition hover:text-[#B91C1C]"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
          Voltar à página inicial
        </NuxtLink>
        <h1 class="font-display mt-2 text-3xl font-bold text-[#1F2937] sm:text-4xl">
          Criar Amigo Secreto
        </h1>
      </div>

      <UiStepperBar :steps="steps" :current-step="currentStep" @select="currentStep = $event" />

      <section class="mt-6 rounded-3xl border border-stone-200/90 bg-white p-5 shadow-md sm:p-8">
        <WizardStepEventInfo
          v-if="currentStep === 1"
          v-model="eventForm"
          :errors="step1Errors"
        />

        <WizardStepParticipants
          v-else-if="currentStep === 2"
          v-model="participants"
          :organizer-name="eventForm.organizerName"
        />

        <WizardStepRestrictions
          v-else-if="currentStep === 3"
          v-model="restrictions"
          :participants="participants"
          :feasibility="feasibility"
          :checking-feasibility="checkingFeasibility"
        />

        <WizardStepReview
          v-else
          v-model:confirmed="reviewConfirmed"
          :event-form="eventForm"
          :participants="participants"
          :restrictions="restrictions"
        />

        <!-- Wizard Footer Actions -->
        <div class="mt-8 flex flex-col-reverse gap-3 border-t border-stone-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <button
            v-if="currentStep > 1"
            type="button"
            :disabled="submitting"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-[#1F2937] transition hover:bg-stone-50 disabled:opacity-50"
            @click="currentStep -= 1"
          >
            <ArrowLeft class="h-4 w-4" />
            Etapa anterior
          </button>
          <span v-else class="text-xs text-stone-500">
            Etapa {{ currentStep }} de {{ steps.length }}
          </span>

          <button
            v-if="currentStep < 4"
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#DC2626]"
            @click="goNext"
          >
            Próxima etapa
            <ArrowRight class="h-4 w-4" />
          </button>

          <button
            v-else
            type="button"
            :disabled="!canDraw"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] px-7 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#16A34A] disabled:cursor-not-allowed disabled:opacity-50"
            @click="handleCreateAndDraw"
          >
            <span
              v-if="submitting"
              class="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
            />
            <Sparkles v-else class="h-4 w-4 text-[#D4AF37]" />
            {{ submitting ? drawStatusLabel : 'Realizar sorteio' }}
          </button>
        </div>
      </section>
    </main>

    <UiAppFooter />
  </div>
</template>
