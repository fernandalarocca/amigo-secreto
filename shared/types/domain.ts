export const EVENT_THEMES = [
  'natal',
  'familia',
  'amigos',
  'empresa',
  'escola',
  'ano_novo',
  'personalizado',
] as const

export type EventTheme = (typeof EVENT_THEMES)[number]

export const EVENT_THEME_LABELS: Record<EventTheme, string> = {
  natal: 'Natal',
  familia: 'Família',
  amigos: 'Amigos',
  empresa: 'Empresa',
  escola: 'Escola',
  ano_novo: 'Ano Novo',
  personalizado: 'Personalizado',
}

export type EventStatus = 'draft' | 'drawn' | 'cancelled'

export type MessageChannel = 'whatsapp_cloud' | 'manual_wa_me' | 'mock'

export type MessageStatus =
  | 'pending'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'manual_pending'
  | 'manual_sent'

export interface EventEntity {
  id: string
  name: string
  organizer_name: string
  event_date: string | null
  event_time: string | null
  location: string | null
  min_gift_value: number | null
  max_gift_value: number | null
  custom_message: string | null
  theme: EventTheme
  status: EventStatus
  management_token_hash: string
  draw_idempotency_key: string | null
  drawn_at: string | null
  created_at: string
  updated_at: string
  expires_at: string
}

export interface ParticipantEntity {
  id: string
  event_id: string
  name: string
  phone: string
  whatsapp_consent_at: string
  reveal_token_hash: string
  reveal_token_encrypted: string | null
  is_organizer: boolean
  created_at: string
  updated_at: string
}

export interface DrawResultEntity {
  id: string
  event_id: string
  participant_id: string
  drawn_participant_id: string
  revealed_at: string | null
  created_at: string
}

export interface DrawRestrictionEntity {
  id: string
  event_id: string
  participant_id: string
  restricted_participant_id: string
  created_at: string
}

export interface MessageLogEntity {
  id: string
  event_id: string
  participant_id: string
  provider_message_id: string | null
  idempotency_key: string
  channel: MessageChannel
  status: MessageStatus
  attempts: number
  error_code: string | null
  error_message: string | null
  sent_at: string | null
  delivered_at: string | null
  read_at: string | null
  created_at: string
  updated_at: string
}

export interface DrawPair {
  participantId: string
  drawnParticipantId: string
}

export interface ParticipantPublicDTO {
  id: string
  name: string
  phoneMasked: string
  phoneE164?: string
  isOrganizer: boolean
  whatsappConsentAt: string
  revealUrl?: string | null
  messageStatus: MessageStatus | null
  messageChannel: MessageChannel | null
  messageError: string | null
  messageAttempts: number
  manualWaMeUrl?: string | null
}

export interface RestrictionPublicDTO {
  id: string
  participantId: string
  participantName: string
  restrictedParticipantId: string
  restrictedParticipantName: string
}

export interface MessagingStatsDTO {
  total: number
  sent: number
  delivered: number
  read: number
  pending: number
  failed: number
  manualPending: number
  manualSent: number
}

export interface EventDashboardDTO {
  event: {
    id: string
    name: string
    organizerName: string
    eventDate: string | null
    eventTime: string | null
    location: string | null
    minGiftValue: number | null
    maxGiftValue: number | null
    customMessage: string | null
    theme: EventTheme
    status: EventStatus
    drawnAt: string | null
    createdAt: string
    expiresAt: string
  }
  participants: ParticipantPublicDTO[]
  restrictions: RestrictionPublicDTO[]
  messagingMode: MessageChannel
  messagingConfigured: boolean
  stats: MessagingStatsDTO
  allMessagesCompleted: boolean
}

export interface RevealDataDTO {
  eventName: string
  organizerName: string
  eventDate: string | null
  eventTime: string | null
  location: string | null
  minGiftValue: number | null
  maxGiftValue: number | null
  customMessage: string | null
  theme: EventTheme
  participantName: string
  isRevealed: boolean
  drawnParticipantName: string | null
  revealedAt: string | null
}
