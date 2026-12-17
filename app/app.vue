<script setup lang="ts">
import { MotionConfig } from 'motion-v'
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div class="flex min-h-screen flex-col">
      <NuxtRouteAnnouncer />
      <NuxtPage />
      <UiToastContainer />
    </div>
  </MotionConfig>
</template>
