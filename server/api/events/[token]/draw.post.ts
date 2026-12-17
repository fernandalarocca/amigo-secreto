import { defineEventHandler, getHeader, getRouterParam, readBody } from 'h3'
import {
  executeDrawAndNotifyService,
  resolvePublicBaseUrl,
} from '../../../services/event-service'
import { enforceRateLimit } from '../../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'draw_event',
    maxRequests: 20,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const body = (await readBody(event).catch(() => ({}))) as { idempotencyKey?: string } | null
  const headerKey = getHeader(event, 'x-idempotency-key')

  return executeDrawAndNotifyService({
    rawManagementToken: token,
    idempotencyKey: body?.idempotencyKey || headerKey,
    baseUrl: resolvePublicBaseUrl(event),
  })
})
