import { defineEventHandler, getRouterParam } from 'h3'
import { getRevealDataService } from '../../services/event-service'
import { enforceRateLimit } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'open_reveal',
    maxRequests: 60,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  return getRevealDataService(token, true)
})
