import { createError, defineEventHandler, getRouterParam } from 'h3'
import {
  buildEventDashboardDTO,
  requireEventByManagementToken,
  resolvePublicBaseUrl,
} from '../../../../../services/event-service'
import { enforceRateLimit } from '../../../../../utils/rate-limit'
import { getEventRepository } from '../../../../../utils/repository'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'manual_confirm',
    maxRequests: 120,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const participantId = getRouterParam(event, 'participantId') || ''

  const aggregate = await requireEventByManagementToken(token)
  if (aggregate.event.status !== 'drawn') {
    throw createError({
      statusCode: 409,
      statusMessage: 'O sorteio ainda não foi realizado.',
    })
  }

  const participant = aggregate.participants.find((p) => p.id === participantId)
  if (!participant) {
    throw createError({ statusCode: 404, statusMessage: 'Participante não encontrado neste evento.' })
  }

  const repo = getEventRepository()
  await repo.upsertMessageLog({
    eventId: aggregate.event.id,
    participantId: participant.id,
    idempotencyKey: `${aggregate.event.id}:${participant.id}:initial`,
    channel: 'manual_wa_me',
    status: 'manual_sent',
    sentAt: new Date().toISOString(),
  })

  const refreshed = await requireEventByManagementToken(token)
  return buildEventDashboardDTO(refreshed, resolvePublicBaseUrl(event))
})
