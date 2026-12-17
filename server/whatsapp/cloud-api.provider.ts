import { formatDateBR, formatGiftRange } from '../../shared/utils/formatters'
import { maskPhone } from '../../shared/utils/phone'
import type { WhatsappProvider, WhatsappSendRequest, WhatsappSendResult } from './provider'

interface MetaMessageSuccessResponse {
  messages?: Array<{ id?: string }>
}

interface MetaErrorResponse {
  error?: {
    message?: string
    code?: number
    error_subcode?: number
  }
}

function buildOptionalDetailsSummary(req: WhatsappSendRequest): string {
  const parts: string[] = []
  const formattedDate = formatDateBR(req.eventDate, req.eventTime)
  if (formattedDate) parts.push(`Data: ${formattedDate}`)
  if (req.location) parts.push(`Local: ${req.location}`)
  const giftRange = formatGiftRange(req.minGiftValue, req.maxGiftValue)
  if (giftRange) parts.push(`Presente: ${giftRange}`)
  if (req.customMessage) parts.push(`Recado: ${req.customMessage}`)
  return parts.length > 0 ? parts.join(' | ') : 'Confira os detalhes no link exclusivo.'
}

export class WhatsappCloudApiProvider implements WhatsappProvider {
  readonly channel = 'whatsapp_cloud' as const

  private readonly accessToken: string
  private readonly phoneNumberId: string
  private readonly apiVersion: string
  private readonly templateName: string
  private readonly templateLanguage: string

  constructor() {
    this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || ''
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || ''
    this.apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0'
    this.templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'amigo_secreto_resultado'
    this.templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || 'pt_BR'

    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('Credenciais da WhatsApp Business Cloud API não configuradas.')
    }
  }

  async sendDrawResult(req: WhatsappSendRequest): Promise<WhatsappSendResult> {
    const recipient = req.phoneE164.replace(/^\+/, '')
    const endpoint = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`

    // Envia via template oficial aprovado pela Meta com link individual seguro para revelação
    // (evitando expor o amigo sorteado em previews de notificação e respeitando regras de template da Meta).
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipient,
      type: 'template',
      template: {
        name: this.templateName,
        language: {
          code: this.templateLanguage,
        },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: req.participantName },
              { type: 'text', text: req.eventName },
              { type: 'text', text: req.revealUrl },
              { type: 'text', text: buildOptionalDetailsSummary(req) },
            ],
          },
        ],
      },
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        const json = (await response.json()) as MetaMessageSuccessResponse
        const messageId = json.messages?.[0]?.id
        if (!messageId) {
          return {
            ok: false,
            errorCode: 'MISSING_MESSAGE_ID',
            errorMessage: 'A API do WhatsApp não retornou o identificador da mensagem.',
            retryable: true,
          }
        }
        return {
          ok: true,
          providerMessageId: messageId,
        }
      }

      const errJson = (await response.json().catch(() => ({}))) as MetaErrorResponse
      const metaCode = String(errJson.error?.code || response.status)
      const isRateLimit = response.status === 429 || metaCode === '130429' || metaCode === '131056'
      const isTransient = response.status >= 500 || isRateLimit

      console.warn(
        `[WhatsApp Cloud API] Falha ao enviar para ${maskPhone(req.phoneE164)}: status=${response.status} code=${metaCode}`,
      )

      return {
        ok: false,
        errorCode: metaCode,
        errorMessage: isRateLimit
          ? 'Limite de envios do WhatsApp atingido temporariamente.'
          : 'Não foi possível entregar a mensagem pelo WhatsApp.',
        retryable: isTransient,
      }
    } catch {
      console.warn(`[WhatsApp Cloud API] Erro de rede ao enviar para ${maskPhone(req.phoneE164)}`)
      return {
        ok: false,
        errorCode: 'NETWORK_ERROR',
        errorMessage: 'Erro de comunicação com os servidores do WhatsApp.',
        retryable: true,
      }
    }
  }
}
