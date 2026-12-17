import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import {
  MIN_PARTICIPANTS,
  participantInputSchema,
  updateEventMetadataSchema,
} from '../../../../shared/schemas/event'
import {
  buildEventDashboardDTO,
  getOperationalMaxParticipants,
  requireEventByManagementToken,
  resolvePublicBaseUrl,
} from '../../../services/event-service'
import { encryptSecret, generateSecureToken, hashToken } from '../../../utils/crypto'
import { checkDrawFeasibility } from '../../../utils/draw-algorithm'
import { enforceRateLimit } from '../../../utils/rate-limit'
import { getEventRepository, RepositoryError } from '../../../utils/repository'
import { sanitizeRequiredText, sanitizeText } from '../../../utils/sanitize'

const patchActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_event'),
    payload: updateEventMetadataSchema,
  }),
  z.object({
    action: z.literal('add_participant'),
    payload: participantInputSchema,
  }),
  z.object({
    action: z.literal('remove_participant'),
    payload: z.object({
      participantId: z.string().min(1),
    }),
  }),
  z.object({
    action: z.literal('update_restrictions'),
    payload: z.object({
      restrictions: z.array(
        z.object({
          participantId: z.string().min(1),
          restrictedParticipantId: z.string().min(1),
        }),
      ),
    }),
  }),
])

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, {
    key: 'patch_event',
    maxRequests: 60,
    windowMs: 60 * 1000,
  })

  const token = getRouterParam(event, 'token') || ''
  const aggregate = await requireEventByManagementToken(token)

  if (aggregate.event.status !== 'draft') {
    throw createError({
      statusCode: 409,
      statusMessage: 'Não é possível alterar informações ou participantes após o sorteio ou cancelamento.',
    })
  }

  const body = await readBody(event)
  const parsed = patchActionSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Requisição de atualização inválida.',
    })
  }

  const repo = getEventRepository()
  const { action, payload } = parsed.data

  if (action === 'update_event') {
    await repo.updateEventMetadata(aggregate.event.id, {
      name: payload.name !== undefined ? sanitizeRequiredText(payload.name) : undefined,
      organizerName:
        payload.organizerName !== undefined
          ? sanitizeRequiredText(payload.organizerName)
          : undefined,
      eventDate: payload.eventDate !== undefined ? payload.eventDate || null : undefined,
      eventTime: payload.eventTime !== undefined ? payload.eventTime || null : undefined,
      location: payload.location !== undefined ? sanitizeText(payload.location) : undefined,
      minGiftValue: payload.minGiftValue,
      maxGiftValue: payload.maxGiftValue,
      customMessage:
        payload.customMessage !== undefined ? sanitizeText(payload.customMessage) : undefined,
      theme: payload.theme,
    })
  } else if (action === 'add_participant') {
    const maxParticipants = getOperationalMaxParticipants()
    if (aggregate.participants.length >= maxParticipants) {
      throw createError({
        statusCode: 400,
        statusMessage: `Limite máximo de ${maxParticipants} participantes atingido.`,
      })
    }

    const revealToken = generateSecureToken(32)
    try {
      await repo.addParticipant(aggregate.event.id, {
        name: sanitizeRequiredText(payload.name),
        phone: payload.phone,
        whatsappConsentAt: new Date().toISOString(),
        revealTokenHash: hashToken(revealToken),
        revealTokenEncrypted: encryptSecret(revealToken),
        isOrganizer: Boolean(payload.isOrganizer),
      })
    } catch (err) {
      if (err instanceof RepositoryError && err.code === 'DUPLICATE_PHONE') {
        throw createError({ statusCode: 409, statusMessage: err.message })
      }
      throw err
    }
  } else if (action === 'remove_participant') {
    if (aggregate.participants.length <= MIN_PARTICIPANTS) {
      throw createError({
        statusCode: 400,
        statusMessage: `O evento deve manter pelo menos ${MIN_PARTICIPANTS} participantes.`,
      })
    }
    await repo.removeParticipant(aggregate.event.id, payload.participantId)
  } else if (action === 'update_restrictions') {
    const participantIds = aggregate.participants.map((p) => p.id)
    const edges = payload.restrictions.map((r) => ({
      giverId: r.participantId,
      receiverId: r.restrictedParticipantId,
    }))
    const feasibility = checkDrawFeasibility(participantIds, edges)
    if (!feasibility.feasible) {
      throw createError({
        statusCode: 422,
        statusMessage: feasibility.reason || 'Combinação de restrições impossível.',
      })
    }
    await repo.replaceRestrictions(aggregate.event.id, payload.restrictions)
  }

  const refreshed = await requireEventByManagementToken(token)
  return buildEventDashboardDTO(refreshed, resolvePublicBaseUrl(event))
})
