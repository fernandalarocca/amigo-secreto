import { createError, defineEventHandler, getHeader } from 'h3'
import { getEventRepository } from '../../utils/repository'

export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) {
    const auth = getHeader(event, 'authorization')
    if (auth !== `Bearer ${secret}`) {
      throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
    }
  }

  const repo = getEventRepository()
  const deletedEvents = await repo.cleanupExpiredEvents()
  return { ok: true, deletedEvents }
})
