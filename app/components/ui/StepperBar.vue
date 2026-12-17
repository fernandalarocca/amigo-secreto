<script setup lang="ts">
import { Check } from 'lucide-vue-next'

export interface StepItem {
  number: number
  title: string
  subtitle: string
}

const props = defineProps<{
  steps: StepItem[]
  currentStep: number
}>()

const emit = defineEmits<{
  select: [stepNumber: number]
}>()
</script>

<template>
  <nav aria-label="Progresso da criação do Amigo Secreto" class="w-full">
    <ol class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <li v-for="step in props.steps" :key="step.number">
        <button
          type="button"
          :disabled="step.number > props.currentStep"
          class="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition"
          :class="[
            step.number === props.currentStep
              ? 'border-[#B91C1C] bg-white shadow-sm ring-2 ring-[#B91C1C]/15'
              : step.number < props.currentStep
                ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50'
                : 'cursor-not-allowed border-stone-200/80 bg-white/60 opacity-65',
          ]"
          :aria-current="step.number === props.currentStep ? 'step' : undefined"
          @click="step.number < props.currentStep && emit('select', step.number)"
        >
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
            :class="[
              step.number < props.currentStep
                ? 'bg-[#16A34A] text-white'
                : step.number === props.currentStep
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-stone-200 text-stone-600',
            ]"
          >
            <Check v-if="step.number < props.currentStep" class="h-4 w-4" />
            <span v-else>{{ step.number }}</span>
          </span>
          <span class="min-w-0">
            <span class="block truncate text-xs font-bold tracking-wide text-[#1F2937] uppercase">
              {{ step.title }}
            </span>
            <span class="block truncate text-xs text-stone-500">
              {{ step.subtitle }}
            </span>
          </span>
        </button>
      </li>
    </ol>
  </nav>
</template>
