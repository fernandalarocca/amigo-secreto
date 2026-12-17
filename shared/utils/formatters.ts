export function formatCurrencyBRL(value: number | null | undefined): string | null {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return null
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export function formatGiftRange(min?: number | null, max?: number | null): string | null {
  const hasMin = min !== null && min !== undefined && !Number.isNaN(min)
  const hasMax = max !== null && max !== undefined && !Number.isNaN(max)

  if (hasMin && hasMax) {
    if (min === max) return formatCurrencyBRL(min)
    return `De ${formatCurrencyBRL(min)} até ${formatCurrencyBRL(max)}`
  }
  if (hasMin) return `A partir de ${formatCurrencyBRL(min)}`
  if (hasMax) return `Até ${formatCurrencyBRL(max)}`
  return null
}

export function formatDateBR(dateStr?: string | null, timeStr?: string | null): string | null {
  if (!dateStr) return null
  const parts = dateStr.split('-')
  if (parts.length !== 3) return dateStr
  const [year, month, day] = parts
  const formattedDate = `${day}/${month}/${year}`
  return timeStr ? `${formattedDate} às ${timeStr}` : formattedDate
}

export function buildWhatsappResultMessage(params: {
  participantName: string
  eventName: string
  drawnParticipantName?: string | null
  revealUrl?: string | null
  eventDate?: string | null
  eventTime?: string | null
  location?: string | null
  minGiftValue?: number | null
  maxGiftValue?: number | null
  customMessage?: string | null
}): string {
  const lines: string[] = [
    '🎁 *Você tem um Amigo Secreto!*',
    '',
    `Olá, ${params.participantName}!`,
    '',
    `O sorteio do evento *${params.eventName}* foi realizado e chegou a hora de descobrir quem você tirou.`,
    '',
  ]

  if (params.drawnParticipantName) {
    lines.push(`🤫 Seu amigo secreto é: *${params.drawnParticipantName}*`)
  } else if (params.revealUrl) {
    lines.push(`🤫 Descubra seu amigo secreto no link exclusivo e confidencial:`)
    lines.push(params.revealUrl)
  }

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
  lines.push('Guarde esse segredo até o dia da revelação!')
  lines.push('')
  lines.push('Boa diversão! 🎄')

  return lines.join('\n')
}
