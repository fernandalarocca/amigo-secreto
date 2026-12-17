import type { FullEventAggregate, EventRepository } from '../utils/repository'
import { decryptSecret } from '../utils/crypto'
import { maskPhone } from '../../shared/utils/phone'
import { WhatsappCloudApiProvider } from './cloud-api.provider'
import { MockWhatsappProvider } from './mock.provider'
import { resolveMessagingMode, type WhatsappProvider, type WhatsappSendRequest } from './provider'

const MAX_RETRIES = 3
const CONCURRENCY_LIMIT = 3

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getProviderInstance(mode: 'whatsapp_cloud' | 'mock'): WhatsappProvider {
  return mode === 'mock' ? new MockWhatsappProvider() : new WhatsappCloudApiProvider()
}

export async function initializeMessageLogsForEvent(
  repo: EventRepository,
  aggregate: FullEventAggregate,
): Promise<void> {
  const { mode } = resolveMessagingMode()
  const initialStatus = mode === 'manual_wa_me' ? 'manual_pending' : 'pending'

  for (const participant of aggregate.participants) {
    const existing = aggregate.messageLogs.find((m) => m.participant_id === participant.id)
    if (existing) continue

    await repo.upsertMessageLog({
      eventId: aggregate.event.id,
      participantId: participant.id,
      idempotencyKey: `${aggregate.event.id}:${participant.id}:initial`,
      channel: mode,
      status: initialStatus,
      attempts: 0,
    })
  }
}

export async function dispatchEventMessages(params: {
  repo: EventRepository
  aggregate: FullEventAggregate
  baseUrl: string
  onlyParticipantIds?: string[]
  retryDelayMs?: number
}): Promise<{
  mode: 'whatsapp_cloud' | 'manual_wa_me' | 'mock'
  dispatched: number
  failed: number
  skipped: number
}> {
  const { repo, aggregate, baseUrl } = params
  const { mode } = resolveMessagingMode()
  const retryDelay = params.retryDelayMs ?? (process.env.VITEST === 'true' ? 5 : 400)

  await initializeMessageLogsForEvent(repo, aggregate)

  if (mode === 'manual_wa_me') {
    return {
      mode,
      dispatched: 0,
      failed: 0,
      skipped: aggregate.participants.length,
    }
  }

  const provider = getProviderInstance(mode)
  const freshAggregate = aggregate
  const drawMap = new Map(freshAggregate.drawResults.map((d) => [d.participant_id, d.drawn_participant_id]))
  const participantMap = new Map(freshAggregate.participants.map((p) => [p.id, p]))

  const targets = freshAggregate.participants.filter((p) => {
    if (params.onlyParticipantIds && !params.onlyParticipantIds.includes(p.id)) {
      return false
    }
    const log = freshAggregate.messageLogs.find((l) => l.participant_id === p.id)
    // Nunca reenvia mensagens já enviadas/entregues/lidas (evita duplicação)
    if (log && ['sent', 'delivered', 'read', 'manual_sent'].includes(log.status)) {
      return false
    }
    return true
  })

  let dispatched = 0
  let failed = 0
  const skipped = freshAggregate.participants.length - targets.length

  const queue = [...targets]

  async function worker() {
    while (queue.length > 0) {
      const participant = queue.shift()
      if (!participant) break

      const drawnId = drawMap.get(participant.id)
      const drawnParticipant = drawnId ? participantMap.get(drawnId) : undefined
      if (!drawnParticipant) continue

      const revealToken = participant.reveal_token_encrypted
        ? decryptSecret(participant.reveal_token_encrypted)
        : ''
      const revealUrl = `${baseUrl.replace(/\/$/, '')}/revelar/${revealToken}`

      const idempotencyKey = `${freshAggregate.event.id}:${participant.id}:initial`
      let log = await repo.upsertMessageLog({
        eventId: freshAggregate.event.id,
        participantId: participant.id,
        idempotencyKey,
        channel: mode,
        status: 'queued',
      })

      const request: WhatsappSendRequest = {
        eventId: freshAggregate.event.id,
        participantId: participant.id,
        participantName: participant.name,
        phoneE164: participant.phone,
        eventName: freshAggregate.event.name,
        drawnParticipantName: drawnParticipant.name,
        revealUrl,
        eventDate: freshAggregate.event.event_date,
        eventTime: freshAggregate.event.event_time,
        location: freshAggregate.event.location,
        minGiftValue: freshAggregate.event.min_gift_value,
        maxGiftValue: freshAggregate.event.max_gift_value,
        customMessage: freshAggregate.event.custom_message,
        idempotencyKey,
      }

      let success = false
      let attempt = log.attempts

      for (let tryIdx = 0; tryIdx < MAX_RETRIES; tryIdx++) {
        attempt += 1
        const result = await provider.sendDrawResult(request)

        if (result.ok) {
          await repo.updateMessageLogById(log.id, {
            status: 'sent',
            provider_message_id: result.providerMessageId || null,
            attempts: attempt,
            error_code: null,
            error_message: null,
            sent_at: new Date().toISOString(),
          })
          success = true
          dispatched += 1
          break
        }

        log = await repo.updateMessageLogById(log.id, {
          status: 'failed',
          attempts: attempt,
          error_code: result.errorCode || 'SEND_ERROR',
          error_message: result.errorMessage || 'Falha no envio.',
        })

        if (!result.retryable || tryIdx === MAX_RETRIES - 1) {
          break
        }

        await sleep(retryDelay * Math.pow(2, tryIdx))
      }

      if (!success) {
        failed += 1
        console.info(`[Queue] Envio falhou para ${maskPhone(participant.phone)}`)
      }

      // Pequeno espaçamento para respeitar limites de taxa da API oficial
      if (mode === 'whatsapp_cloud') {
        await sleep(80)
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY_LIMIT, Math.max(1, targets.length)) }, () =>
    worker(),
  )
  await Promise.all(workers)

  return { mode, dispatched, failed, skipped }
}
