export interface CountryDialCode {
  code: string
  iso: string
  label: string
  minDigits: number
  maxDigits: number
}

export const COUNTRY_DIAL_CODES: CountryDialCode[] = [
  { code: '+55', iso: 'BR', label: 'Brasil (+55)', minDigits: 10, maxDigits: 11 },
  { code: '+351', iso: 'PT', label: 'Portugal (+351)', minDigits: 9, maxDigits: 9 },
  { code: '+1', iso: 'US', label: 'EUA / Canadá (+1)', minDigits: 10, maxDigits: 10 },
  { code: '+54', iso: 'AR', label: 'Argentina (+54)', minDigits: 10, maxDigits: 11 },
  { code: '+598', iso: 'UY', label: 'Uruguai (+598)', minDigits: 8, maxDigits: 9 },
  { code: '+595', iso: 'PY', label: 'Paraguai (+595)', minDigits: 9, maxDigits: 9 },
  { code: '+56', iso: 'CL', label: 'Chile (+56)', minDigits: 9, maxDigits: 9 },
  { code: '+52', iso: 'MX', label: 'México (+52)', minDigits: 10, maxDigits: 10 },
  { code: '+34', iso: 'ES', label: 'Espanha (+34)', minDigits: 9, maxDigits: 9 },
  { code: '+44', iso: 'GB', label: 'Reino Unido (+44)', minDigits: 10, maxDigits: 10 },
  { code: '+33', iso: 'FR', label: 'França (+33)', minDigits: 9, maxDigits: 9 },
  { code: '+49', iso: 'DE', label: 'Alemanha (+49)', minDigits: 10, maxDigits: 11 },
  { code: '+39', iso: 'IT', label: 'Itália (+39)', minDigits: 9, maxDigits: 10 },
]

export function stripNonDigits(value: string): string {
  return value.replace(/\D/g, '')
}

/**
 * Formata automaticamente números brasileiros (DDD + 8 ou 9 dígitos).
 */
export function formatBrazilianPhone(input: string): string {
  let digits = stripNonDigits(input)
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2)
  }
  digits = digits.slice(0, 11)

  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

/**
 * Valida se a string está no formato estrito E.164 (+ seguido de 7 a 15 dígitos).
 */
export function isValidE164Phone(phone: string): boolean {
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) {
    return false
  }
  if (phone.startsWith('+55')) {
    const national = phone.slice(3)
    // DDD válido (11..99) + 8 ou 9 dígitos (celular começa com 9 quando 11 dígitos)
    if (!/^[1-9]{2}(\d{8}|9\d{8})$/.test(national)) {
      return false
    }
    // Rejeita sequências repetidas como +5511999999999
    if (/^(\d)\1+$/.test(national.slice(2))) {
      return false
    }
  }
  return true
}

/**
 * Normaliza um telefone com código do país selecionado para E.164.
 * Retorna null caso não seja um número válido.
 */
export function normalizePhoneToE164(rawPhone: string, countryCode = '+55'): string | null {
  const trimmed = rawPhone.trim()
  if (!trimmed) return null

  // Já veio em E.164
  if (trimmed.startsWith('+')) {
    const cleaned = `+${stripNonDigits(trimmed)}`
    return isValidE164Phone(cleaned) ? cleaned : null
  }

  let digits = stripNonDigits(trimmed)
  // Remove 0 inicial comum em DDDs locais (ex: 011...)
  if (countryCode === '+55' && digits.startsWith('0') && digits.length >= 11) {
    digits = digits.slice(1)
  }

  const dialDigits = stripNonDigits(countryCode)
  if (!dialDigits) return null

  // Se o usuário já incluiu o DDI sem '+'
  if (
    countryCode === '+55' &&
    digits.startsWith('55') &&
    (digits.length === 12 || digits.length === 13)
  ) {
    const candidate = `+${digits}`
    return isValidE164Phone(candidate) ? candidate : null
  }

  const country = COUNTRY_DIAL_CODES.find((c) => c.code === countryCode)
  if (country) {
    if (digits.length < country.minDigits || digits.length > country.maxDigits) {
      return null
    }
  } else if (digits.length < 7 || digits.length > 13) {
    return null
  }

  const e164 = `+${dialDigits}${digits}`
  return isValidE164Phone(e164) ? e164 : null
}

/**
 * Mascara telefone E.164 para exibição segura e logs (ex: +55 (11) ****-9999).
 */
export function maskPhone(e164: string): string {
  const clean = e164.trim()
  if (!clean) return '***'
  if (clean.length <= 6) return '***'
  const prefix = clean.slice(0, Math.min(5, clean.length - 4))
  const suffix = clean.slice(-4)
  return `${prefix}****${suffix}`
}

/**
 * Formata telefone E.164 para visualização amigável.
 */
export function formatPhoneDisplay(e164: string): string {
  if (e164.startsWith('+55')) {
    return `+55 ${formatBrazilianPhone(e164.slice(3))}`
  }
  return e164
}
