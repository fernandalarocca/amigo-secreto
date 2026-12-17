/**
 * Sanitiza entradas textuais removendo caracteres de controle e potenciais tags HTML/script.
 */
export function sanitizeText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null
  const withoutControl = Array.from(value)
    .filter((ch) => {
      const code = ch.charCodeAt(0)
      if (code === 0x09 || code === 0x0a || code === 0x0d) return true
      return code >= 0x20 && code !== 0x7f
    })
    .join('')

  const cleaned = withoutControl.replace(/[<>]/g, '').trim()
  return cleaned.length > 0 ? cleaned : null
}

export function sanitizeRequiredText(value: string): string {
  return sanitizeText(value) ?? ''
}
