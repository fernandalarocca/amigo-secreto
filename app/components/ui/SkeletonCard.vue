<template>
  <div class="animate-pulse space-y-6 rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-8">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="space-y-2">
        <div class="h-6 w-48 rounded-lg bg-stone-200" />
        <div class="h-4 w-72 rounded-lg bg-stone-100" />
      </div>
      <div class="h-10 w-36 rounded-xl bg-stone-200" />
    </div>
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div v-for="i in 4" :key="i" class="h-24 rounded-2xl bg-stone-100" />
    </div>
    <div class="space-y-3">
      <div v-for="i in 4" :key="i" class="h-14 rounded-2xl bg-stone-100" />
    </div>
  </div>
</template>
