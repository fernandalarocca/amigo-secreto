import { createError, defineEventHandler, getHeader, readRawBody } from 'h3'
import { verifyMetaWebhookSignature } from '../../utils/crypto'
import { getEventRepository } from '../../utils/repository'

interface MetaWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        statuses?: Array<{
          id?: string
          status?: string
          timestamp?: string
          errors?: Array<{ code?: number; title?: string; message?: string }>
        }>
      }
    }>
  }>
}

export default defineEventHandler(async (event) => {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim() || ''
  if (!appSecret) {
    throw createError({
      statusCode: 503,
      statusMessage: 'WHATSAPP_APP_SECRET não configurado para validação de webhooks.',
    })
  }

  const rawBody = (await readRawBody(event, 'utf8')) || ''
  const signature = getHeader(event, 'x-hub-signature-256')

  if (!verifyMetaWebhookSignature(rawBody, signature, appSecret)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Assinatura do webhook inválida.',
    })
  }

  let payload: MetaWebhookPayload
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'JSON do webhook inválido.' })
  }

  const repo = getEventRepository()
  let processed = 0
  let duplicates = 0

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      for (const st of change.value?.statuses || []) {
        if (!st.id || !st.status) continue
        if (!['sent', 'delivered', 'read', 'failed'].includes(st.status)) continue

        const timestampMs = st.timestamp ? Number(st.timestamp) * 1000 : Date.now()
        const timestampIso = Number.isFinite(timestampMs)
          ? new Date(timestampMs).toISOString()
          : new Date().toISOString()

        const err = st.errors?.[0]
        const result = await repo.updateMessageStatusFromWebhook({
          providerMessageId: st.id,
          status: st.status as 'sent' | 'delivered' | 'read' | 'failed',
          timestampIso,
          errorCode: err?.code ? String(err.code) : null,
          errorMessage: err?.title || err?.message || null,
        })

        if (result.updated) processed += 1
        if (result.duplicate) duplicates += 1
      }
    }
  }

  return { ok: true, processed, duplicates }
})
