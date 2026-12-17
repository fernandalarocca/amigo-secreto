import { onMounted, ref } from 'vue'

export function useReducedMotion() {
  const prefersReducedMotion = ref(false)

  onMounted(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    prefersReducedMotion.value = media.matches
    const handler = (event: MediaQueryListEvent) => {
      prefersReducedMotion.value = event.matches
    }
    media.addEventListener('change', handler)
  })

  return { prefersReducedMotion }
}
