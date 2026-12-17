import { z } from 'zod'
import { EVENT_THEMES } from '../types/domain'
import { isValidE164Phone, normalizePhoneToE164 } from '../utils/phone'

export const MIN_PARTICIPANTS = 3
export const DEFAULT_MAX_PARTICIPANTS = 200

export const baseEventInfoSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do evento deve ter pelo menos 2 caracteres.')
    .max(120, 'O nome do evento deve ter no máximo 120 caracteres.'),
  organizerName: z
    .string()
    .trim()
    .min(2, 'O nome do organizador deve ter pelo menos 2 caracteres.')
    .max(100, 'O nome do organizador deve ter no máximo 100 caracteres.'),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data válida (AAAA-MM-DD).')
    .nullable()
    .optional()
    .or(z.literal('')),
  eventTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Informe um horário válido (HH:MM).')
    .nullable()
    .optional()
    .or(z.literal('')),
  location: z
    .string()
    .trim()
    .max(200, 'O local deve ter no máximo 200 caracteres.')
    .nullable()
    .optional()
    .or(z.literal('')),
  minGiftValue: z
    .number()
    .min(0, 'O valor mínimo não pode ser negativo.')
    .max(100000, 'Valor muito alto.')
    .nullable()
    .optional(),
  maxGiftValue: z
    .number()
    .min(0, 'O valor máximo não pode ser negativo.')
    .max(100000, 'Valor muito alto.')
    .nullable()
    .optional(),
  customMessage: z
    .string()
    .trim()
    .max(500, 'A mensagem personalizada deve ter no máximo 500 caracteres.')
    .nullable()
    .optional()
    .or(z.literal('')),
  theme: z.enum(EVENT_THEMES).default('natal'),
})

export const eventInfoSchema = baseEventInfoSchema.superRefine((data, ctx) => {
  if (
    data.minGiftValue !== null &&
    data.minGiftValue !== undefined &&
    data.maxGiftValue !== null &&
    data.maxGiftValue !== undefined &&
    data.maxGiftValue < data.minGiftValue
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['maxGiftValue'],
      message: 'O valor máximo deve ser maior ou igual ao valor mínimo.',
    })
  }
})

export const participantInputSchema = z
  .object({
    clientKey: z.string().trim().min(1).max(80).optional(),
    name: z
      .string()
      .trim()
      .min(2, 'O nome do participante deve ter pelo menos 2 caracteres.')
      .max(100, 'O nome do participante deve ter no máximo 100 caracteres.'),
    phone: z.string().trim().min(6, 'Informe um número de WhatsApp válido.'),
    countryCode: z.string().trim().default('+55'),
    whatsappConsent: z.boolean().refine((val) => val === true, {
      message: 'É obrigatório confirmar a autorização para recebimento da mensagem.',
    }),
    isOrganizer: z.boolean().optional().default(false),
  })
  .transform((item, ctx) => {
    const normalized = isValidE164Phone(item.phone)
      ? item.phone
      : normalizePhoneToE164(item.phone, item.countryCode)

    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Número de telefone inválido. Verifique o DDD/código do país e os dígitos.',
      })
      return z.NEVER
    }

    return {
      ...item,
      phone: normalized,
    }
  })

export const restrictionPairInputSchema = z
  .object({
    giverIndex: z.number().int().min(0),
    receiverIndex: z.number().int().min(0),
    reciprocal: z.boolean().optional().default(false),
  })
  .refine((data) => data.giverIndex !== data.receiverIndex, {
    message: 'Um participante não precisa de restrição contra si mesmo.',
  })

export const createEventPayloadSchema = z
  .object({
    event: eventInfoSchema,
    participants: z
      .array(participantInputSchema)
      .min(MIN_PARTICIPANTS, `São necessários pelo menos ${MIN_PARTICIPANTS} participantes.`)
      .max(DEFAULT_MAX_PARTICIPANTS, `Limite máximo de ${DEFAULT_MAX_PARTICIPANTS} participantes.`),
    restrictions: z.array(restrictionPairInputSchema).optional().default([]),
  })
  .superRefine((data, ctx) => {
    const seenPhones = new Set<string>()
    data.participants.forEach((p, idx) => {
      if (seenPhones.has(p.phone)) {
        ctx.addIssue({
          code: 'custom',
          path: ['participants', idx, 'phone'],
          message: `O telefone ${p.phone} está duplicado neste evento.`,
        })
      }
      seenPhones.add(p.phone)
    })

    const count = data.participants.length
    data.restrictions.forEach((r, idx) => {
      if (r.giverIndex >= count || r.receiverIndex >= count) {
        ctx.addIssue({
          code: 'custom',
          path: ['restrictions', idx],
          message: 'Restrição referencia participante inexistente.',
        })
      }
    })
  })

export const updateEventMetadataSchema = baseEventInfoSchema.partial().refine(
  (data) => {
    if (
      data.minGiftValue !== null &&
      data.minGiftValue !== undefined &&
      data.maxGiftValue !== null &&
      data.maxGiftValue !== undefined
    ) {
      return data.maxGiftValue >= data.minGiftValue
    }
    return true
  },
  {
    message: 'O valor máximo deve ser maior ou igual ao valor mínimo.',
    path: ['maxGiftValue'],
  },
)

export const validateRestrictionsPayloadSchema = z.object({
  participantIds: z.array(z.string().min(1)).min(MIN_PARTICIPANTS),
  restrictions: z.array(
    z.object({
      giverId: z.string().min(1),
      receiverId: z.string().min(1),
    }),
  ),
})
