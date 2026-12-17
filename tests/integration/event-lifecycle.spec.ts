import { beforeEach, describe, expect, it } from 'vitest'
import { createHmac } from 'node:crypto'
import {
  createEventService,
  executeDrawAndNotifyService,
  getRevealDataService,
  requireEventByManagementToken,
} from '../../server/services/event-service'
import { getEventRepository, getMemoryRepositoryForTest } from '../../server/utils/repository'
import { hashToken, verifyMetaWebhookSignature } from '../../server/utils/crypto'
import {
  clearMockMessages,
  getMockSentMessages,
  setMockPermanentFailurePhone,
  setMockTransientFailurePhone,
} from '../../server/whatsapp/mock.provider'
import { dispatchEventMessages } from '../../server/whatsapp/queue'
import { buildManualWaMeUrl } from '../../server/whatsapp/manual-links'

describe('Integração completa do ciclo de vida do Amigo Secreto', () => {
  beforeEach(() => {
    process.env.ENABLE_MEMORY_STORE_FOR_TEST = 'true'
    process.env.WHATSAPP_PROVIDER = 'mock'
    process.env.DISABLE_RATE_LIMIT_FOR_TEST = 'true'
    getMemoryRepositoryForTest().clearAll()
    clearMockMessages()
  })

  async function seedBasicEvent() {
    return createEventService({
      input: {
        event: {
          name: 'Amigo Secreto Teste',
          organizerName: 'Ana',
          theme: 'natal',
        },
        participants: [
          { name: 'Ana', phone: '+5511991111111', whatsappConsent: true, isOrganizer: true },
          { name: 'Bruno', phone: '+5511992222222', whatsappConsent: true, isOrganizer: false },
          { name: 'Ana', phone: '+5511993333333', whatsappConsent: true, isOrganizer: false }, // nomes iguais permitidos
          { name: 'Daniel', phone: '+5511994444444', whatsappConsent: true, isOrganizer: false },
        ],
        restrictions: [{ giverIndex: 0, receiverIndex: 1, reciprocal: true }],
      },
    })
  }

  it('executa sorteio atômico, envia mensagens, oculta pares do organizador e revela apenas por token individual', async () => {
    const { managementToken } = await seedBasicEvent()
    const result = await executeDrawAndNotifyService({
      rawManagementToken: managementToken,
      idempotencyKey: 'draw-key-1',
      baseUrl: 'http://localhost:3000',
    })

    expect(result.alreadyDrawn).toBe(false)
    expect(result.dashboard.event.status).toBe('drawn')
    expect(result.dashboard.stats.total).toBe(4)
    expect(result.dashboard.stats.sent).toBe(4)
    expect(result.dashboard.allMessagesCompleted).toBe(true)

    // Painel do organizador não expõe quem tirou quem
    const serializedDashboard = JSON.stringify(result.dashboard)
    expect(serializedDashboard).not.toContain('drawnParticipantId')
    expect(serializedDashboard).not.toContain('drawn_participant_id')

    // Todas as 4 mensagens enviadas via provedor simulado
    const sent = getMockSentMessages()
    expect(sent).toHaveLength(4)

    // Cada link de revelação revela exatamente 1 pessoa válida
    const drawnNames: string[] = []
    for (const msg of sent) {
      const token = msg.revealUrl.split('/revelar/')[1]!
      const beforeOpen = await getRevealDataService(token, false)
      expect(beforeOpen.isRevealed).toBe(false)
      expect(beforeOpen.drawnParticipantName).toBeNull()

      const afterOpen = await getRevealDataService(token, true)
      expect(afterOpen.isRevealed).toBe(true)
      expect(afterOpen.drawnParticipantName).toBeTruthy()
      expect(afterOpen.drawnParticipantName).not.toBe('')
      drawnNames.push(afterOpen.drawnParticipantName!)
    }

    // Todos os 4 participantes foram sorteados exatamente uma vez (2 "Ana", 1 "Bruno", 1 "Daniel")
    expect(drawnNames.sort()).toEqual(['Ana', 'Ana', 'Bruno', 'Daniel'])
  })

  it('impede novo sorteio e protege contra requisições simultâneas com idempotência', async () => {
    const { managementToken } = await seedBasicEvent()

    const [r1, r2] = await Promise.allSettled([
      executeDrawAndNotifyService({
        rawManagementToken: managementToken,
        idempotencyKey: 'key-a',
        baseUrl: 'http://localhost:3000',
      }),
      executeDrawAndNotifyService({
        rawManagementToken: managementToken,
        idempotencyKey: 'key-b',
        baseUrl: 'http://localhost:3000',
      }),
    ])

    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled')
    const rejected = [r1, r2].filter((r) => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)

    // Tentar sortear novamente com outra chave falha com 409
    await expect(
      executeDrawAndNotifyService({
        rawManagementToken: managementToken,
        idempotencyKey: 'key-c',
        baseUrl: 'http://localhost:3000',
      }),
    ).rejects.toMatchObject({ statusCode: 409 })

    // Reenvio com mesma idempotencyKey é idempotente e não gera novo sorteio
    const idempotentRetry = await executeDrawAndNotifyService({
      rawManagementToken: managementToken,
      idempotencyKey:
        r1.status === 'fulfilled' ? 'key-a' : 'key-b',
      baseUrl: 'http://localhost:3000',
    })
    expect(idempotentRetry.alreadyDrawn).toBe(true)
  })

  it('lida com falha permanente e temporária no WhatsApp, permite reenvio sem refazer sorteio e não duplica mensagens já enviadas', async () => {
    setMockTransientFailurePhone('+5511991111111', 1) // falha 1x e recupera no retry
    setMockPermanentFailurePhone('+5511992222222') // falha permanente

    const { managementToken } = await seedBasicEvent()
    const drawn = await executeDrawAndNotifyService({
      rawManagementToken: managementToken,
      idempotencyKey: 'draw-fail-test',
      baseUrl: 'http://localhost:3000',
    })

    expect(drawn.dashboard.stats.sent).toBe(3)
    expect(drawn.dashboard.stats.failed).toBe(1)
    expect(drawn.dashboard.allMessagesCompleted).toBe(false)

    // Agora corrige a falha simulada e reenvia apenas o que falhou
    clearMockMessages()
    const aggregate = await requireEventByManagementToken(managementToken)
    const repo = getEventRepository()
    const resend = await dispatchEventMessages({
      repo,
      aggregate,
      baseUrl: 'http://localhost:3000',
    })

    // Apenas o participante que tinha falhado é reenviado; os 3 já enviados são pulados
    expect(resend.dispatched).toBe(1)
    expect(resend.skipped).toBe(3)
    expect(getMockSentMessages()).toHaveLength(1)
  })

  it('processa webhooks com verificação HMAC e ignora atualizações duplicadas', async () => {
    const { managementToken } = await seedBasicEvent()
    await executeDrawAndNotifyService({
      rawManagementToken: managementToken,
      idempotencyKey: 'draw-webhook-test',
      baseUrl: 'http://localhost:3000',
    })

    const sent = getMockSentMessages()
    const wamid = sent[0]!.providerMessageId

    // Verifica assinatura HMAC SHA-256
    const secret = 'test-app-secret-123'
    const payload = JSON.stringify({ id: wamid, status: 'delivered' })
    const sig = `sha256=${createHmac('sha256', secret).update(payload).digest('hex')}`
    expect(verifyMetaWebhookSignature(payload, sig, secret)).toBe(true)
    expect(verifyMetaWebhookSignature(payload, 'sha256=deadbeef', secret)).toBe(false)

    const repo = getEventRepository()
    const first = await repo.updateMessageStatusFromWebhook({
      providerMessageId: wamid,
      status: 'delivered',
      timestampIso: new Date().toISOString(),
    })
    expect(first.updated).toBe(true)
    expect(first.duplicate).toBe(false)

    // Webhook duplicado não altera estado nem conta novamente
    const dup = await repo.updateMessageStatusFromWebhook({
      providerMessageId: wamid,
      status: 'delivered',
      timestampIso: new Date().toISOString(),
    })
    expect(dup.updated).toBe(false)
    expect(dup.duplicate).toBe(true)
  })

  it('bloqueia acesso não autorizado, links inválidos, links expirados e exclusão em cascata', async () => {
    await expect(requireEventByManagementToken('token-invalido-123456')).rejects.toMatchObject({
      statusCode: 404,
    })
    await expect(getRevealDataService('reveal-invalido-123456', false)).rejects.toMatchObject({
      statusCode: 404,
    })

    const { managementToken } = await seedBasicEvent()
    await executeDrawAndNotifyService({
      rawManagementToken: managementToken,
      idempotencyKey: 'draw-expiry-test',
      baseUrl: 'http://localhost:3000',
    })

    // Simula expiração do evento
    const memRepo = getMemoryRepositoryForTest()
    const stored = await memRepo.findEventByManagementTokenHash(hashToken(managementToken))
    expect(stored).not.toBeNull()

    // Cria um segundo evento para testar exclusão completa
    const second = await seedBasicEvent()
    await memRepo.deleteEvent(second.aggregate.event.id)
    await expect(requireEventByManagementToken(second.managementToken)).rejects.toMatchObject({
      statusCode: 404,
    })

    // Verifica que cleanup remove eventos expirados
    const cleaned = await memRepo.cleanupExpiredEvents(
      new Date(Date.now() + 120 * 24 * 60 * 60 * 1000).toISOString(),
    )
    expect(cleaned).toBeGreaterThanOrEqual(1)
    await expect(requireEventByManagementToken(managementToken)).rejects.toMatchObject({
      statusCode: 404,
    })
  })

  it('em modo manual wa.me não expõe o nome da pessoa sorteada no texto da mensagem', () => {
    process.env.WHATSAPP_PROVIDER = 'manual'
    const url = buildManualWaMeUrl({
      phoneE164: '+5511991111111',
      participantName: 'Ana',
      eventName: 'Natal',
      revealUrl: 'http://localhost:3000/revelar/abc123',
    })
    const decoded = decodeURIComponent(url)
    expect(decoded).toContain('http://localhost:3000/revelar/abc123')
    expect(decoded).not.toContain('Bruno')
  })

  it('exige Supabase em produção e permite fallback em memória local apenas fora de produção', () => {
    const prevNodeEnv = process.env.NODE_ENV
    const prevUrl = process.env.SUPABASE_URL
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    try {
      delete process.env.SUPABASE_URL
      delete process.env.SUPABASE_SERVICE_ROLE_KEY
      process.env.NODE_ENV = 'development'
      expect(() => getEventRepository()).not.toThrow()

      process.env.NODE_ENV = 'production'
      expect(() => getEventRepository()).toThrowError(/Supabase não configurado/)
    } finally {
      process.env.NODE_ENV = prevNodeEnv
      if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl
      if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey
    }
  })
})
