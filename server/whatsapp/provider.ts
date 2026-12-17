import type { MessageChannel } from '../../shared/types/domain'

export interface WhatsappSendRequest {
  eventId: string
  participantId: string
  participantName: string
  phoneE164: string
  eventName: string
  drawnParticipantName: string
  revealUrl: string
  eventDate: string | null
  eventTime: string | null
  location: string | null
  minGiftValue: number | null
  maxGiftValue: number | null
  customMessage: string | null
  idempotencyKey: string
}

export interface WhatsappSendResult {
  ok: boolean
  providerMessageId?: string
  errorCode?: string
  errorMessage?: string
  retryable?: boolean
}

export interface WhatsappProvider {
  readonly channel: MessageChannel
  sendDrawResult(request: WhatsappSendRequest): Promise<WhatsappSendResult>
}

export function resolveMessagingMode(): { mode: MessageChannel; configured: boolean } {
  const providerPref = (process.env.WHATSAPP_PROVIDER || 'auto').trim().toLowerCase()

  if (providerPref === 'mock') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('O provedor simulado (mock) não pode ser utilizado em ambiente de produção.')
    }
    return { mode: 'mock', configured: true }
  }

  const hasCloudCreds = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  )

  if (providerPref === 'manual') {
    return { mode: 'manual_wa_me', configured: false }
  }

  if (hasCloudCreds) {
    return { mode: 'whatsapp_cloud', configured: true }
  }

  return { mode: 'manual_wa_me', configured: false }
}
