import { describe, expect, it } from 'vitest'
import { createEventPayloadSchema } from '#shared/schemas/event'
import {
  formatBrazilianPhone,
  isValidE164Phone,
  maskPhone,
  normalizePhoneToE164,
} from '#shared/utils/phone'
import { buildWhatsappResultMessage } from '#shared/utils/formatters'

describe('Validação de telefones e schemas Zod', () => {
  it('formata números brasileiros automaticamente', () => {
    expect(formatBrazilianPhone('11999998888')).toBe('(11) 99999-8888')
    expect(formatBrazilianPhone('1133334444')).toBe('(11) 3333-4444')
    expect(formatBrazilianPhone('+5511999998888')).toBe('(11) 99999-8888')
  })

  it('normaliza números válidos para formato E.164', () => {
    expect(normalizePhoneToE164('(11) 99999-8888', '+55')).toBe('+5511999998888')
    expect(normalizePhoneToE164('011999998888', '+55')).toBe('+5511999998888')
    expect(normalizePhoneToE164('912345678', '+351')).toBe('+351912345678')
    expect(normalizePhoneToE164('+14155552671', '+1')).toBe('+14155552671')
  })

  it('rejeita telefones inválidos', () => {
    expect(normalizePhoneToE164('12345', '+55')).toBeNull()
    expect(normalizePhoneToE164('(11) 99999-9999', '+55')).toBeNull() // sequência repetida
    expect(normalizePhoneToE164('00999998888', '+55')).toBeNull() // DDD inválido
    expect(isValidE164Phone('11999998888')).toBe(false)
    expect(isValidE164Phone('+55111234')).toBe(false)
  })

  it('mascara números de telefone para logs com segurança', () => {
    const masked = maskPhone('+5511999998888')
    expect(masked).toContain('****')
    expect(masked).not.toContain('99999')
    expect(masked.endsWith('8888')).toBe(true)
  })

  it('rejeita telefones duplicados no mesmo evento e aceita nomes iguais', () => {
    const duplicatePhones = createEventPayloadSchema.safeParse({
      event: { name: 'Natal', organizerName: 'Ana', theme: 'natal' },
      participants: [
        { name: 'Ana', phone: '(11) 99111-1111', countryCode: '+55', whatsappConsent: true },
        { name: 'Bruno', phone: '+5511991111111', countryCode: '+55', whatsappConsent: true },
        { name: 'Carla', phone: '(11) 99333-3333', countryCode: '+55', whatsappConsent: true },
      ],
      restrictions: [],
    })
    expect(duplicatePhones.success).toBe(false)

    const sameNames = createEventPayloadSchema.safeParse({
      event: { name: 'Natal', organizerName: 'Ana', theme: 'natal' },
      participants: [
        { name: 'João Silva', phone: '(11) 99111-1111', countryCode: '+55', whatsappConsent: true },
        { name: 'João Silva', phone: '(11) 99222-2222', countryCode: '+55', whatsappConsent: true },
        { name: 'Maria', phone: '(11) 99333-3333', countryCode: '+55', whatsappConsent: true },
      ],
      restrictions: [],
    })
    expect(sameNames.success).toBe(true)
  })

  it('omite campos opcionais não preenchidos na mensagem do WhatsApp', () => {
    const msg = buildWhatsappResultMessage({
      participantName: 'Carla',
      eventName: 'Amigo da Firma',
      drawnParticipantName: 'Bruno',
      eventDate: null,
      location: null,
      minGiftValue: null,
      maxGiftValue: null,
      customMessage: null,
    })
    expect(msg).toContain('Olá, Carla!')
    expect(msg).toContain('*Bruno*')
    expect(msg).not.toContain('📅')
    expect(msg).not.toContain('📍')
    expect(msg).not.toContain('💰')
    expect(msg).not.toContain('💌')
  })
})
