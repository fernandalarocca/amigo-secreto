import { defineEventHandler, getRouterParam } from 'h3'
import {
  buildEventDashboardDTO,
  requireEventByManagementToken,
  resolvePublicBaseUrl,
} from '../../../services/event-service'
import { enforceRateLimit } from '../../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'get_event',
    maxRequests: 120,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const aggregate = await requireEventByManagementToken(token)
  return buildEventDashboardDTO(aggregate, resolvePublicBaseUrl(event))
})
