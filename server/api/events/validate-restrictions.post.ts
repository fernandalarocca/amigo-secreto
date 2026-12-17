import { createError, defineEventHandler, readBody } from 'h3'
import { validateRestrictionsPayloadSchema } from '../../../shared/schemas/event'
import { checkDrawFeasibility } from '../../utils/draw-algorithm'
import { enforceRateLimit } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'validate_restrictions',
    maxRequests: 60,
    windowMs: 60 * 1000,
  })

  const body = await readBody(event)
  const parsed = validateRestrictionsPayloadSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Dados inválidos para validação de restrições.',
    })
  }

  return checkDrawFeasibility(parsed.data.participantIds, parsed.data.restrictions)
})
