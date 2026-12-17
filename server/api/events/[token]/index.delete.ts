import { defineEventHandler, getQuery, getRouterParam } from 'h3'
import {
  buildEventDashboardDTO,
  requireEventByManagementToken,
  resolvePublicBaseUrl,
} from '../../../services/event-service'
import { enforceRateLimit } from '../../../utils/rate-limit'
import { getEventRepository } from '../../../utils/repository'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'delete_event',
    maxRequests: 20,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const query = getQuery(event)
  const mode = query.mode === 'cancel' ? 'cancel' : 'delete'

  const aggregate = await requireEventByManagementToken(token)
  const repo = getEventRepository()

  if (mode === 'cancel') {
    await repo.cancelEvent(aggregate.event.id)
    const refreshed = await requireEventByManagementToken(token)
    return {
      action: 'cancelled',
      dashboard: buildEventDashboardDTO(refreshed, resolvePublicBaseUrl(event)),
    }
  }

  await repo.deleteEvent(aggregate.event.id)
  return {
    action: 'deleted',
  }
})
