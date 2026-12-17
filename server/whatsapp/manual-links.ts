import { formatDateBR, formatGiftRange } from '../../shared/utils/formatters'

/**
 * Gera link oficial wa.me para envio manual sem expor o nome da pessoa sorteada.
 */
export function buildManualWaMeUrl(params: {
  phoneE164: string
  participantName: string
  eventName: string
  revealUrl: string
  eventDate?: string | null
  eventTime?: string | null
  location?: string | null
  minGiftValue?: number | null
  maxGiftValue?: number | null
  customMessage?: string | null
}): string {
  const digits = params.phoneE164.replace(/\D/g, '')
  const lines: string[] = [
    '🎁 *Você tem um Amigo Secreto!*',
    '',
    `Olá, ${params.participantName}!`,
    '',
    `O sorteio do evento *${params.eventName}* já foi realizado!`,
    '',
    '🤫 Clique no seu link individual e confidencial para descobrir quem você tirou:',
    params.revealUrl,
  ]

  const formattedDate = formatDateBR(params.eventDate, params.eventTime)
  if (formattedDate) {
    lines.push('')
    lines.push(`📅 Data da revelação: ${formattedDate}`)
  }
  if (params.location) {
    lines.push('')
    lines.push(`📍 Local: ${params.location}`)
  }
  const giftRange = formatGiftRange(params.minGiftValue, params.maxGiftValue)
  if (giftRange) {
    lines.push('')
    lines.push(`💰 Valor do presente: ${giftRange}`)
  }
  if (params.customMessage) {
    lines.push('')
    lines.push(`💌 ${params.customMessage}`)
  }

  lines.push('')
  lines.push('Guarde esse segredo até o dia da revelação! 🎄')

  const text = encodeURIComponent(lines.join('\n'))
  return `https://wa.me/${digits}?text=${text}`
}
