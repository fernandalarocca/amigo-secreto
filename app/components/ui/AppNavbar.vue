<script setup lang="ts">
import { ref } from 'vue'
import { Gift, Menu, X } from 'lucide-vue-next'

const mobileOpen = ref(false)

const navLinks = [
  { label: 'Como funciona', href: '/#como-funciona' },
  { label: 'Benefícios', href: '/#beneficios' },
  { label: 'Dúvidas', href: '/#duvidas' },
  { label: 'Privacidade', href: '/#privacidade' },
]
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-amber-200/70 bg-[#FFF8E7]/90 backdrop-blur-md">
    <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
      <NuxtLink
        to="/"
        class="group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none"
      >
        <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B91C1C] text-white shadow-sm transition group-hover:scale-105 group-hover:bg-[#DC2626]">
          <Gift class="h-5 w-5 text-[#FFF8E7]" />
        </span>
        <span class="font-display text-xl font-bold tracking-tight text-[#1F2937]">
          Amigo <span class="text-[#B91C1C]">Secreto</span>
        </span>
      </NuxtLink>

      <nav aria-label="Navegação principal" class="hidden items-center gap-7 md:flex">
        <NuxtLink
          v-for="link in navLinks"
          :key="link.href"
          :to="link.href"
          class="text-sm font-semibold text-stone-700 transition hover:text-[#B91C1C]"
        >
          {{ link.label }}
        </NuxtLink>
      </nav>

      <div class="hidden md:flex">
        <NuxtLink
          to="/criar"
          class="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#DC2626]"
        >
          Criar Amigo Secreto
        </NuxtLink>
      </div>

      <button
        type="button"
        class="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white p-2 text-[#1F2937] md:hidden"
        :aria-expanded="mobileOpen"
        aria-label="Abrir menu de navegação"
        @click="mobileOpen = !mobileOpen"
      >
        <X v-if="mobileOpen" class="h-5 w-5" />
        <Menu v-else class="h-5 w-5" />
      </button>
    </div>

    <div
      v-if="mobileOpen"
      class="border-t border-amber-200/70 bg-white px-4 py-4 md:hidden"
    >
      <nav aria-label="Navegação móvel" class="flex flex-col gap-3">
        <NuxtLink
          v-for="link in navLinks"
          :key="link.href"
          :to="link.href"
          class="rounded-xl px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-[#FFF8E7] hover:text-[#B91C1C]"
          @click="mobileOpen = false"
        >
          {{ link.label }}
        </NuxtLink>
        <NuxtLink
          to="/criar"
          class="mt-1 inline-flex items-center justify-center rounded-xl bg-[#B91C1C] px-4 py-3 text-sm font-semibold text-white"
          @click="mobileOpen = false"
        >
          Criar Amigo Secreto
        </NuxtLink>
      </nav>
    </div>
  </header>
</template>
