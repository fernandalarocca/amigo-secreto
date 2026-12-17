import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import {
  buildEventDashboardDTO,
  requireEventByManagementToken,
  resolvePublicBaseUrl,
} from '../../../../services/event-service'
import { enforceRateLimit } from '../../../../utils/rate-limit'
import { getEventRepository } from '../../../../utils/repository'
import { dispatchEventMessages } from '../../../../whatsapp/queue'

const sendMessagesBodySchema = z
  .object({
    participantIds: z.array(z.string().min(1)).optional(),
  })
  .optional()

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'resend_messages',
    maxRequests: 25,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const aggregate = await requireEventByManagementToken(token)

  if (aggregate.event.status !== 'drawn') {
    throw createError({
      statusCode: 409,
      statusMessage: 'Realize o sorteio antes de enviar as mensagens.',
    })
  }

  const rawBody = await readBody(event).catch(() => undefined)
  const parsed = sendMessagesBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Parâmetros de envio inválidos.' })
  }

  const repo = getEventRepository()
  // Reenviar mensagens nunca realiza um novo sorteio; apenas despacha pendentes/com falha
  const summary = await dispatchEventMessages({
    repo,
    aggregate,
    baseUrl: resolvePublicBaseUrl(event),
    onlyParticipantIds: parsed.data?.participantIds,
  })

  const refreshed = await requireEventByManagementToken(token)
  return {
    summary,
    dashboard: buildEventDashboardDTO(refreshed, resolvePublicBaseUrl(event)),
  }
})
