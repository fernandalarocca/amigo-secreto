import type { H3Event } from 'h3'
import { createError, getRequestURL } from 'h3'
import type {
  EventDashboardDTO,
  MessagingStatsDTO,
  ParticipantPublicDTO,
  RevealDataDTO,
} from '../../shared/types/domain'
import { maskPhone } from '../../shared/utils/phone'
import { decryptSecret, encryptSecret, generateSecureToken, hashToken } from '../utils/crypto'
import {
  checkDrawFeasibility,
  generateSecretSantaDraw,
} from '../utils/draw-algorithm'
import {
  getEventRepository,
  RepositoryError,
  type FullEventAggregate,
} from '../utils/repository'
import { sanitizeRequiredText, sanitizeText } from '../utils/sanitize'
import { buildManualWaMeUrl } from '../whatsapp/manual-links'
import { resolveMessagingMode } from '../whatsapp/provider'
import { dispatchEventMessages, initializeMessageLogsForEvent } from '../whatsapp/queue'

export function resolvePublicBaseUrl(event?: H3Event): string {
  const configured = process.env.NUXT_PUBLIC_APP_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')
  if (event) {
    const reqUrl = getRequestURL(event)
    return `${reqUrl.protocol}//${reqUrl.host}`
  }
  return 'http://localhost:3000'
}

export function getOperationalMaxParticipants(): number {
  const val = Number(process.env.MAX_PARTICIPANTS_PER_EVENT || 200)
  return Number.isFinite(val) && val >= 3 ? val : 200
}

export function getRetentionDays(): number {
  const val = Number(process.env.EVENT_RETENTION_DAYS || 90)
  return Number.isFinite(val) && val >= 1 ? val : 90
}

export function computeMessagingStats(aggregate: FullEventAggregate): MessagingStatsDTO {
  const logByParticipant = new Map(aggregate.messageLogs.map((l) => [l.participant_id, l]))
  const stats: MessagingStatsDTO = {
    total: aggregate.participants.length,
    sent: 0,
    delivered: 0,
    read: 0,
    pending: 0,
    failed: 0,
    manualPending: 0,
    manualSent: 0,
  }

  for (const p of aggregate.participants) {
    const log = logByParticipant.get(p.id)
    if (!log) {
      if (aggregate.event.status === 'drawn') {
        stats.pending += 1
      }
      continue
    }
    switch (log.status) {
      case 'sent':
        stats.sent += 1
        break
      case 'delivered':
        stats.sent += 1
        stats.delivered += 1
        break
      case 'read':
        stats.sent += 1
        stats.delivered += 1
        stats.read += 1
        break
      case 'failed':
        stats.failed += 1
        break
      case 'manual_pending':
        stats.manualPending += 1
        break
      case 'manual_sent':
        stats.manualSent += 1
        stats.sent += 1
        break
      case 'pending':
      case 'queued':
      default:
        stats.pending += 1
        break
    }
  }

  return stats
}

export function buildEventDashboardDTO(
  aggregate: FullEventAggregate,
  baseUrl: string,
): EventDashboardDTO {
  const { mode, configured } = resolveMessagingMode()
  const logByParticipant = new Map(aggregate.messageLogs.map((l) => [l.participant_id, l]))
  const participantNameMap = new Map(aggregate.participants.map((p) => [p.id, p.name]))
  const isDrawn = aggregate.event.status === 'drawn'

  const participants: ParticipantPublicDTO[] = aggregate.participants.map((p) => {
    const log = logByParticipant.get(p.id)
    let revealUrl: string | null = null
    let manualWaMeUrl: string | null = null

    if (isDrawn && p.reveal_token_encrypted) {
      try {
        const revealToken = decryptSecret(p.reveal_token_encrypted)
        revealUrl = `${baseUrl}/revelar/${revealToken}`
        if (mode === 'manual_wa_me') {
          manualWaMeUrl = buildManualWaMeUrl({
            phoneE164: p.phone,
            participantName: p.name,
            eventName: aggregate.event.name,
            revealUrl,
            eventDate: aggregate.event.event_date,
            eventTime: aggregate.event.event_time,
            location: aggregate.event.location,
            minGiftValue: aggregate.event.min_gift_value,
            maxGiftValue: aggregate.event.max_gift_value,
            customMessage: aggregate.event.custom_message,
          })
        }
      } catch {
        revealUrl = null
      }
    }

    return {
      id: p.id,
      name: p.name,
      phoneMasked: maskPhone(p.phone),
      isOrganizer: p.is_organizer,
      whatsappConsentAt: p.whatsapp_consent_at,
      revealUrl,
      messageStatus: log?.status ?? null,
      messageChannel: log?.channel ?? null,
      messageError: log?.error_message ?? null,
      messageAttempts: log?.attempts ?? 0,
      manualWaMeUrl,
    }
  })

  const stats = computeMessagingStats(aggregate)
  const allMessagesCompleted =
    isDrawn &&
    stats.total > 0 &&
    stats.pending === 0 &&
    stats.failed === 0 &&
    stats.manualPending === 0

  return {
    event: {
      id: aggregate.event.id,
      name: aggregate.event.name,
      organizerName: aggregate.event.organizer_name,
      eventDate: aggregate.event.event_date,
      eventTime: aggregate.event.event_time,
      location: aggregate.event.location,
      minGiftValue: aggregate.event.min_gift_value,
      maxGiftValue: aggregate.event.max_gift_value,
      customMessage: aggregate.event.custom_message,
      theme: aggregate.event.theme,
      status: aggregate.event.status,
      drawnAt: aggregate.event.drawn_at,
      createdAt: aggregate.event.created_at,
      expiresAt: aggregate.event.expires_at,
    },
    participants,
    restrictions: aggregate.restrictions.map((r) => ({
      id: r.id,
      participantId: r.participant_id,
      participantName: participantNameMap.get(r.participant_id) || 'Participante',
      restrictedParticipantId: r.restricted_participant_id,
      restrictedParticipantName: participantNameMap.get(r.restricted_participant_id) || 'Participante',
    })),
    messagingMode: mode,
    messagingConfigured: configured,
    stats,
    allMessagesCompleted,
  }
}

export async function requireEventByManagementToken(rawToken: string): Promise<FullEventAggregate> {
  if (!rawToken || rawToken.length < 16) {
    throw createError({ statusCode: 404, statusMessage: 'Evento não encontrado.' })
  }
  const repo = getEventRepository()
  const aggregate = await repo.findEventByManagementTokenHash(hashToken(rawToken))
  if (!aggregate) {
    throw createError({ statusCode: 404, statusMessage: 'Link de gerenciamento inválido ou evento excluído.' })
  }
  if (new Date(aggregate.event.expires_at).getTime() <= Date.now()) {
    throw createError({ statusCode: 410, statusMessage: 'Este evento expirou de acordo com nossa política de retenção.' })
  }
  return aggregate
}

export async function createEventService(params: {
  input: {
    event: {
      name: string
      organizerName: string
      eventDate?: string | null
      eventTime?: string | null
      location?: string | null
      minGiftValue?: number | null
      maxGiftValue?: number | null
      customMessage?: string | null
      theme: 'natal' | 'familia' | 'amigos' | 'empresa' | 'escola' | 'ano_novo' | 'personalizado'
    }
    participants: Array<{
      name: string
      phone: string
      whatsappConsent: boolean
      isOrganizer?: boolean
    }>
    restrictions: Array<{
      giverIndex: number
      receiverIndex: number
      reciprocal: boolean
    }>
  }
}) {
  const maxParticipants = getOperationalMaxParticipants()
  if (params.input.participants.length > maxParticipants) {
    throw createError({
      statusCode: 400,
      statusMessage: `O limite operacional máximo é de ${maxParticipants} participantes por evento.`,
    })
  }

  // Pré-validação de viabilidade matemática das restrições
  const tempIds = params.input.participants.map((_, idx) => String(idx))
  const edges: Array<{ giverId: string; receiverId: string }> = []
  for (const r of params.input.restrictions) {
    edges.push({ giverId: String(r.giverIndex), receiverId: String(r.receiverIndex) })
    if (r.reciprocal) {
      edges.push({ giverId: String(r.receiverIndex), receiverId: String(r.giverIndex) })
    }
  }
  const feasibility = checkDrawFeasibility(tempIds, edges)
  if (!feasibility.feasible) {
    throw createError({
      statusCode: 422,
      statusMessage: feasibility.reason || 'Combinação de restrições impossível para o sorteio.',
    })
  }

  const managementToken = generateSecureToken(32)
  const nowIso = new Date().toISOString()
  const expiresAt = new Date(Date.now() + getRetentionDays() * 24 * 60 * 60 * 1000).toISOString()

  const repo = getEventRepository()
  try {
    const aggregate = await repo.createEvent({
      event: {
        name: sanitizeRequiredText(params.input.event.name),
        organizerName: sanitizeRequiredText(params.input.event.organizerName),
        eventDate: params.input.event.eventDate || null,
        eventTime: params.input.event.eventTime || null,
        location: sanitizeText(params.input.event.location),
        minGiftValue: params.input.event.minGiftValue ?? null,
        maxGiftValue: params.input.event.maxGiftValue ?? null,
        customMessage: sanitizeText(params.input.event.customMessage),
        theme: params.input.event.theme,
        managementTokenHash: hashToken(managementToken),
        expiresAt,
      },
      participants: params.input.participants.map((p) => {
        const revealToken = generateSecureToken(32)
        return {
          name: sanitizeRequiredText(p.name),
          phone: p.phone,
          whatsappConsentAt: nowIso,
          revealTokenHash: hashToken(revealToken),
          revealTokenEncrypted: encryptSecret(revealToken),
          isOrganizer: Boolean(p.isOrganizer),
        }
      }),
      restrictions: params.input.restrictions,
    })

    return { managementToken, aggregate }
  } catch (err) {
    if (err instanceof RepositoryError && err.code === 'DUPLICATE_PHONE') {
      throw createError({ statusCode: 409, statusMessage: err.message })
    }
    throw err
  }
}

export async function executeDrawAndNotifyService(params: {
  rawManagementToken: string
  idempotencyKey?: string
  baseUrl: string
}) {
  const repo = getEventRepository()
  const aggregate = await requireEventByManagementToken(params.rawManagementToken)

  if (aggregate.event.status === 'cancelled') {
    throw createError({ statusCode: 409, statusMessage: 'Este evento foi cancelado e não pode ser sorteado.' })
  }

  const effectiveIdempotencyKey =
    params.idempotencyKey?.trim() || `draw:${aggregate.event.id}:default`

  if (aggregate.event.status === 'drawn') {
    if (aggregate.event.draw_idempotency_key === effectiveIdempotencyKey) {
      return {
        alreadyDrawn: true,
        dashboard: buildEventDashboardDTO(aggregate, params.baseUrl),
      }
    }
    throw createError({
      statusCode: 409,
      statusMessage: 'O sorteio deste evento já foi realizado e não pode ser refeito.',
    })
  }

  const participantIds = aggregate.participants.map((p) => p.id)
  const restrictions = aggregate.restrictions.map((r) => ({
    giverId: r.participant_id,
    receiverId: r.restricted_participant_id,
  }))

  const feasibility = checkDrawFeasibility(participantIds, restrictions)
  if (!feasibility.feasible) {
    throw createError({
      statusCode: 422,
      statusMessage: feasibility.reason || 'Combinação de restrições impossível para o sorteio.',
    })
  }

  const pairs = generateSecretSantaDraw(participantIds, restrictions)

  try {
    await repo.executeAtomicDraw(aggregate.event.id, effectiveIdempotencyKey, pairs)
  } catch (err) {
    if (err instanceof RepositoryError) {
      if (err.code === 'EVENT_ALREADY_DRAWN' || err.code === 'CONFLICT') {
        throw createError({ statusCode: 409, statusMessage: err.message })
      }
      if (err.code === 'MINIMUM_PARTICIPANTS_REQUIRED' || err.code === 'RESTRICTION_VIOLATED') {
        throw createError({ statusCode: 422, statusMessage: err.message })
      }
    }
    throw err
  }

  const updated = await repo.findEventByManagementTokenHash(hashToken(params.rawManagementToken))
  if (!updated) {
    throw createError({ statusCode: 500, statusMessage: 'Erro ao recarregar dados após sorteio.' })
  }

  await initializeMessageLogsForEvent(repo, updated)
  const afterInit = await repo.findEventByManagementTokenHash(hashToken(params.rawManagementToken))
  if (afterInit) {
    await dispatchEventMessages({
      repo,
      aggregate: afterInit,
      baseUrl: params.baseUrl,
    })
  }

  const finalAggregate =
    (await repo.findEventByManagementTokenHash(hashToken(params.rawManagementToken))) || updated

  return {
    alreadyDrawn: false,
    dashboard: buildEventDashboardDTO(finalAggregate, params.baseUrl),
  }
}

export async function getRevealDataService(rawRevealToken: string, markOpened: boolean): Promise<RevealDataDTO> {
  if (!rawRevealToken || rawRevealToken.length < 16) {
    throw createError({ statusCode: 404, statusMessage: 'Link de revelação inválido.' })
  }
  const repo = getEventRepository()
  const lookup = await repo.findRevealByTokenHash(hashToken(rawRevealToken))
  if (!lookup) {
    throw createError({ statusCode: 404, statusMessage: 'Link de revelação inválido ou não encontrado.' })
  }
  if (new Date(lookup.event.expires_at).getTime() <= Date.now()) {
    throw createError({ statusCode: 410, statusMessage: 'Este link de revelação expirou.' })
  }
  if (lookup.event.status === 'cancelled') {
    throw createError({ statusCode: 410, statusMessage: 'Este evento foi cancelado pelo organizador.' })
  }
  if (lookup.event.status !== 'drawn' || !lookup.drawResult || !lookup.drawnParticipant) {
    throw createError({ statusCode: 409, statusMessage: 'O sorteio deste evento ainda não foi realizado.' })
  }

  let revealedAt = lookup.drawResult.revealed_at
  if (markOpened && !revealedAt) {
    revealedAt = await repo.markRevealOpened(lookup.drawResult.id)
  }

  const isRevealed = Boolean(revealedAt)

  return {
    eventName: lookup.event.name,
    organizerName: lookup.event.organizer_name,
    eventDate: lookup.event.event_date,
    eventTime: lookup.event.event_time,
    location: lookup.event.location,
    minGiftValue: lookup.event.min_gift_value,
    maxGiftValue: lookup.event.max_gift_value,
    customMessage: lookup.event.custom_message,
    theme: lookup.event.theme,
    participantName: lookup.participant.name,
    isRevealed,
    drawnParticipantName: isRevealed ? lookup.drawnParticipant.name : null,
    revealedAt,
  }
}
