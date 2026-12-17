export function useConfetti() {
  async function fireCelebration() {
    if (!import.meta.client) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const confetti = (await import('canvas-confetti')).default
    const colors = ['#B91C1C', '#DC2626', '#14532D', '#16A34A', '#D4AF37', '#FFF8E7']

    confetti({
      particleCount: 80,
      spread: 75,
      origin: { y: 0.6 },
      colors,
    })

    window.setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 60,
        origin: { x: 0.15, y: 0.65 },
        colors,
      })
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 60,
        origin: { x: 0.85, y: 0.65 },
        colors,
      })
    }, 240)
  }

  return { fireCelebration }
}
