import { randomUUID } from 'node:crypto'
import type { WhatsappProvider, WhatsappSendRequest, WhatsappSendResult } from './provider'

export interface MockSentMessageRecord {
  providerMessageId: string
  participantId: string
  phoneE164: string
  eventName: string
  revealUrl: string
  idempotencyKey: string
  sentAt: string
}

const mockSentMessages: MockSentMessageRecord[] = []
const failingPhones = new Set<string>()
const transientFailingPhones = new Map<string, number>()

export function getMockSentMessages(): MockSentMessageRecord[] {
  return [...mockSentMessages]
}

export function clearMockMessages(): void {
  mockSentMessages.length = 0
  failingPhones.clear()
  transientFailingPhones.clear()
}

export function setMockPermanentFailurePhone(phoneE164: string): void {
  failingPhones.add(phoneE164)
}

export function setMockTransientFailurePhone(phoneE164: string, failTimes: number): void {
  transientFailingPhones.set(phoneE164, failTimes)
}

export class MockWhatsappProvider implements WhatsappProvider {
  readonly channel = 'mock' as const

  async sendDrawResult(req: WhatsappSendRequest): Promise<WhatsappSendResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MockWhatsappProvider é proibido em produção.')
    }

    if (failingPhones.has(req.phoneE164)) {
      return {
        ok: false,
        errorCode: 'MOCK_PERMANENT_FAIL',
        errorMessage: 'Falha simulada permanente no envio.',
        retryable: false,
      }
    }

    const transientRemaining = transientFailingPhones.get(req.phoneE164) ?? 0
    if (transientRemaining > 0) {
      transientFailingPhones.set(req.phoneE164, transientRemaining - 1)
      return {
        ok: false,
        errorCode: 'MOCK_TRANSIENT_FAIL',
        errorMessage: 'Falha simulada temporária no envio.',
        retryable: true,
      }
    }

    const providerMessageId = `wamid.mock.${randomUUID()}`
    mockSentMessages.push({
      providerMessageId,
      participantId: req.participantId,
      phoneE164: req.phoneE164,
      eventName: req.eventName,
      revealUrl: req.revealUrl,
      idempotencyKey: req.idempotencyKey,
      sentAt: new Date().toISOString(),
    })

    return {
      ok: true,
      providerMessageId,
    }
  }
}
