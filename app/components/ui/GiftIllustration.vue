<script setup lang="ts">
withDefaults(
  defineProps<{
    opened?: boolean
    size?: 'md' | 'lg'
  }>(),
  {
    opened: false,
    size: 'lg',
  },
)
</script>

<template>
  <div
    class="relative inline-flex items-center justify-center select-none"
    :class="size === 'lg' ? 'h-64 w-64 sm:h-72 sm:w-72' : 'h-48 w-48'"
    aria-hidden="true"
  >
    <!-- Soft golden aura -->
    <div
      class="absolute inset-4 rounded-full bg-gradient-to-tr from-[#D4AF37]/25 via-[#FFF8E7] to-[#B91C1C]/15 blur-xl"
    />

    <svg
      viewBox="0 0 260 260"
      fill="none"
      class="relative h-full w-full drop-shadow-xl"
    >
      <!-- Subtle festive stars & snowflakes -->
      <path
        d="M42 54L45 62L53 65L45 68L42 76L39 68L31 65L39 62L42 54Z"
        fill="#D4AF37"
      />
      <path
        d="M214 68L216.5 74.5L223 77L216.5 79.5L214 86L211.5 79.5L205 77L211.5 74.5L214 68Z"
        fill="#D4AF37"
      />
      <circle cx="56" cy="186" r="4" fill="#16A34A" fill-opacity="0.35" />
      <circle cx="212" cy="176" r="5" fill="#B91C1C" fill-opacity="0.25" />

      <!-- Snowflake -->
      <g stroke="#14532D" stroke-opacity="0.25" stroke-width="2" stroke-linecap="round">
        <line x1="194" y1="32" x2="194" y2="48" />
        <line x1="186" y1="40" x2="202" y2="40" />
        <line x1="188.5" y1="34.5" x2="199.5" y2="45.5" />
        <line x1="199.5" y1="34.5" x2="188.5" y2="45.5" />
      </g>

      <!-- Gift box shadow -->
      <ellipse cx="130" cy="218" rx="74" ry="12" fill="#1F2937" fill-opacity="0.12" />

      <!-- Gift Box Body -->
      <rect x="58" y="114" width="144" height="98" rx="14" fill="#B91C1C" />
      <rect x="58" y="114" width="144" height="14" fill="#991B1B" fill-opacity="0.45" />
      <!-- Vertical Ribbon -->
      <rect x="116" y="114" width="28" height="98" fill="#D4AF37" />
      <rect x="122" y="114" width="6" height="98" fill="#FDE68A" fill-opacity="0.45" />

      <!-- Gift Box Lid (animates upward & tilts when opened) -->
      <g
        class="origin-bottom-left transition-transform duration-500 ease-out"
        :style="
          opened
            ? 'transform: translate(-10px, -34px) rotate(-14deg);'
            : 'transform: translate(0px, 0px) rotate(0deg);'
        "
      >
        <rect x="48" y="88" width="164" height="32" rx="10" fill="#DC2626" />
        <rect x="116" y="88" width="28" height="32" fill="#D4AF37" />
        <!-- Ribbon Bow -->
        <path
          d="M130 88C115 62 84 62 88 80C91 92 115 90 130 88Z"
          fill="#D4AF37"
        />
        <path
          d="M130 88C145 62 176 62 172 80C169 92 145 90 130 88Z"
          fill="#EAB308"
        />
        <circle cx="130" cy="86" r="9" fill="#FACC15" />
      </g>

      <!-- Small secondary green gift box on side when closed -->
      <g v-if="!opened">
        <rect x="172" y="166" width="46" height="44" rx="8" fill="#14532D" />
        <rect x="190" y="166" width="10" height="44" fill="#D4AF37" />
        <rect x="168" y="158" width="54" height="12" rx="4" fill="#16A34A" />
        <rect x="190" y="158" width="10" height="12" fill="#D4AF37" />
      </g>
    </svg>
  </div>
</template>
