import { createError, defineEventHandler, readBody } from 'h3'
import { createEventPayloadSchema } from '../../../shared/schemas/event'
import {
  buildEventDashboardDTO,
  createEventService,
  resolvePublicBaseUrl,
} from '../../services/event-service'
import { enforceRateLimit } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'create_event',
    maxRequests: 20,
    windowMs: 10 * 60 * 1000,
  })

  const body = await readBody(event)
  const parsed = createEventPayloadSchema.safeParse(body)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    throw createError({
      statusCode: 400,
      statusMessage: firstIssue?.message || 'Dados inválidos ao criar evento.',
      data: { issues: parsed.error.issues },
    })
  }

  const { managementToken, aggregate } = await createEventService({
    input: parsed.data,
  })

  const baseUrl = resolvePublicBaseUrl(event)
  return {
    managementToken,
    dashboard: buildEventDashboardDTO(aggregate, baseUrl),
  }
})
