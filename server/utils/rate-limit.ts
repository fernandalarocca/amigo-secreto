import { createError, getRequestHeader, type H3Event } from 'h3'

interface RateBucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, RateBucket>()

export function getClientIp(event: H3Event): string {
  const forwarded = getRequestHeader(event, 'x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = getRequestHeader(event, 'x-real-ip')
  if (realIp) return realIp.trim()
  return event.node.req.socket?.remoteAddress || 'unknown'
}

export function enforceRateLimit(
  event: H3Event,
  options: { key: string; maxRequests: number; windowMs: number },
): void {
  if (process.env.DISABLE_RATE_LIMIT_FOR_TEST === 'true') {
    return
  }

  const now = Date.now()
  const ip = getClientIp(event)
  const bucketKey = `${options.key}:${ip}`

  // Limpeza periódica para evitar crescimento ilimitado em memória
  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k)
    }
  }

  const existing = buckets.get(bucketKey)
  if (!existing || existing.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + options.windowMs })
    return
  }

  if (existing.count >= options.maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    throw createError({
      statusCode: 429,
      statusMessage: 'Muitas requisições. Aguarde alguns instantes e tente novamente.',
      data: { retryAfterSeconds: retryAfterSec },
    })
  }

  existing.count += 1
}

export function resetRateLimits(): void {
  buckets.clear()
}
