import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const DEV_FALLBACK_PEPPER = 'amigo-secreto-dev-pepper-do-not-use-in-prod-0001'
const DEV_FALLBACK_ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

function getPepper(): string {
  const configured = process.env.TOKEN_PEPPER?.trim()
  if (configured && configured.length >= 16) {
    return configured
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('TOKEN_PEPPER deve ser configurado em ambiente de produção.')
  }
  return DEV_FALLBACK_PEPPER
}

function getEncryptionKeyBuffer(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY?.trim()
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex')
  }
  if (raw && raw.length >= 32) {
    return createHash('sha256').update(raw).digest()
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('APP_ENCRYPTION_KEY deve ser configurado com 64 caracteres hex em produção.')
  }
  return Buffer.from(DEV_FALLBACK_ENC_KEY, 'hex')
}

/**
 * Gera um token criptograficamente seguro (256 bits de entropia por padrão) em base64url.
 */
export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/**
 * Gera hash SHA-256 com pepper para armazenamento seguro de tokens no banco de dados.
 */
export function hashToken(token: string): string {
  return createHmac('sha256', getPepper()).update(token).digest('hex')
}

/**
 * Criptografa dados sensíveis (ex: reveal token para reenvio) com AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKeyBuffer()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`
}

/**
 * Descriptografa dados criptografados com encryptSecret.
 */
export function decryptSecret(payload: string): string {
  const parts = payload.split('.')
  if (parts.length !== 3) {
    throw new Error('Payload criptografado inválido.')
  }
  const [ivB64, tagB64, dataB64] = parts as [string, string, string]
  const key = getEncryptionKeyBuffer()
  const iv = Buffer.from(ivB64, 'base64url')
  const authTag = Buffer.from(tagB64, 'base64url')
  const encrypted = Buffer.from(dataB64, 'base64url')

  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}

/**
 * Verifica assinatura HMAC-SHA256 dos webhooks da Meta (header X-Hub-Signature-256).
 */
export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  appSecret: string,
): boolean {
  if (!signatureHeader || !appSecret) return false
  if (!signatureHeader.startsWith('sha256=')) return false

  const receivedHex = signatureHeader.slice('sha256='.length).trim()
  if (!/^[0-9a-fA-F]{64}$/.test(receivedHex)) return false

  const expectedHex = createHmac('sha256', appSecret).update(rawBody).digest('hex')
  const a = Buffer.from(receivedHex, 'hex')
  const b = Buffer.from(expectedHex, 'hex')

  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
