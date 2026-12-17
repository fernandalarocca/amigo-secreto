export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: string
  title: string
  description?: string
  variant: ToastVariant
}

export function useToast() {
  const toasts = useState<ToastItem[]>('app-toasts', () => [])

  function remove(id: string) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function show(payload: {
    title: string
    description?: string
    variant?: ToastVariant
    durationMs?: number
  }) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const item: ToastItem = {
      id,
      title: payload.title,
      description: payload.description,
      variant: payload.variant || 'info',
    }
    toasts.value = [...toasts.value, item]

    if (import.meta.client) {
      const duration = payload.durationMs ?? 4500
      window.setTimeout(() => remove(id), duration)
    }
    return id
  }

  return {
    toasts,
    show,
    remove,
    success: (title: string, description?: string) => show({ title, description, variant: 'success' }),
    error: (title: string, description?: string) => show({ title, description, variant: 'error', durationMs: 6000 }),
    info: (title: string, description?: string) => show({ title, description, variant: 'info' }),
    warning: (title: string, description?: string) => show({ title, description, variant: 'warning', durationMs: 5500 }),
  }
}
