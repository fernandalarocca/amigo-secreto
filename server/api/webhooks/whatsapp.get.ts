import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const mode = query['hub.mode']
  const verifyToken = query['hub.verify_token']
  const challenge = query['hub.challenge']

  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim()
  if (!expectedToken) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Webhook verify token não configurado.',
    })
  }

  if (mode === 'subscribe' && verifyToken === expectedToken && typeof challenge === 'string') {
    setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
    return challenge
  }

  throw createError({ statusCode: 403, statusMessage: 'Verificação do webhook falhou.' })
})
