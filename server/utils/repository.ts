import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createError } from 'h3'
import { randomUUID } from 'node:crypto'
import type {
  DrawPair,
  DrawRestrictionEntity,
  DrawResultEntity,
  EventEntity,
  EventTheme,
  MessageChannel,
  MessageLogEntity,
  MessageStatus,
  ParticipantEntity,
} from '../../shared/types/domain'

export interface CreateEventRecordInput {
  event: {
    name: string
    organizerName: string
    eventDate: string | null
    eventTime: string | null
    location: string | null
    minGiftValue: number | null
    maxGiftValue: number | null
    customMessage: string | null
    theme: EventTheme
    managementTokenHash: string
    expiresAt: string
  }
  participants: Array<{
    name: string
    phone: string
    whatsappConsentAt: string
    revealTokenHash: string
    revealTokenEncrypted: string
    isOrganizer: boolean
  }>
  restrictions: Array<{
    giverIndex: number
    receiverIndex: number
    reciprocal: boolean
  }>
}

export interface UpdateEventMetadataInput {
  name?: string
  organizerName?: string
  eventDate?: string | null
  eventTime?: string | null
  location?: string | null
  minGiftValue?: number | null
  maxGiftValue?: number | null
  customMessage?: string | null
  theme?: EventTheme
}

export interface CreateParticipantRecordInput {
  name: string
  phone: string
  whatsappConsentAt: string
  revealTokenHash: string
  revealTokenEncrypted: string
  isOrganizer: boolean
}

export interface FullEventAggregate {
  event: EventEntity
  participants: ParticipantEntity[]
  restrictions: DrawRestrictionEntity[]
  drawResults: DrawResultEntity[]
  messageLogs: MessageLogEntity[]
}

export interface RevealLookupResult {
  event: EventEntity
  participant: ParticipantEntity
  drawnParticipant: ParticipantEntity | null
  drawResult: DrawResultEntity | null
}

export interface EventRepository {
  createEvent(input: CreateEventRecordInput): Promise<FullEventAggregate>
  findEventByManagementTokenHash(tokenHash: string): Promise<FullEventAggregate | null>
  findRevealByTokenHash(tokenHash: string): Promise<RevealLookupResult | null>
  markRevealOpened(drawResultId: string): Promise<string>
  updateEventMetadata(eventId: string, patch: UpdateEventMetadataInput): Promise<EventEntity>
  addParticipant(eventId: string, participant: CreateParticipantRecordInput): Promise<ParticipantEntity>
  removeParticipant(eventId: string, participantId: string): Promise<void>
  replaceRestrictions(
    eventId: string,
    edges: Array<{ participantId: string; restrictedParticipantId: string }>,
  ): Promise<DrawRestrictionEntity[]>
  executeAtomicDraw(
    eventId: string,
    idempotencyKey: string,
    pairs: DrawPair[],
  ): Promise<{ alreadyDrawn: boolean; drawnAt: string }>
  cancelEvent(eventId: string): Promise<EventEntity>
  deleteEvent(eventId: string): Promise<void>
  upsertMessageLog(input: {
    eventId: string
    participantId: string
    idempotencyKey: string
    channel: MessageChannel
    status: MessageStatus
    providerMessageId?: string | null
    attempts?: number
    errorCode?: string | null
    errorMessage?: string | null
    sentAt?: string | null
  }): Promise<MessageLogEntity>
  updateMessageLogById(
    logId: string,
    patch: Partial<{
      status: MessageStatus
      provider_message_id: string | null
      attempts: number
      error_code: string | null
      error_message: string | null
      sent_at: string | null
      delivered_at: string | null
      read_at: string | null
    }>,
  ): Promise<MessageLogEntity>
  updateMessageStatusFromWebhook(input: {
    providerMessageId: string
    status: 'sent' | 'delivered' | 'read' | 'failed'
    timestampIso: string
    errorCode?: string | null
    errorMessage?: string | null
  }): Promise<{ updated: boolean; duplicate: boolean }>
  cleanupExpiredEvents(nowIso?: string): Promise<number>
}

export class RepositoryError extends Error {
  constructor(
    public readonly code:
      | 'EVENT_NOT_FOUND'
      | 'EVENT_EXPIRED'
      | 'EVENT_CANCELLED'
      | 'EVENT_ALREADY_DRAWN'
      | 'DUPLICATE_PHONE'
      | 'MINIMUM_PARTICIPANTS_REQUIRED'
      | 'RESTRICTION_VIOLATED'
      | 'CONFLICT'
      | 'DB_ERROR',
    message: string,
  ) {
    super(message)
  }
}

class SupabaseEventRepository implements EventRepository {
  constructor(private readonly client: SupabaseClient) {}

  async createEvent(input: CreateEventRecordInput): Promise<FullEventAggregate> {
    const { data: eventRow, error: eventErr } = await this.client
      .from('events')
      .insert({
        name: input.event.name,
        organizer_name: input.event.organizerName,
        event_date: input.event.eventDate,
        event_time: input.event.eventTime,
        location: input.event.location,
        min_gift_value: input.event.minGiftValue,
        max_gift_value: input.event.maxGiftValue,
        custom_message: input.event.customMessage,
        theme: input.event.theme,
        status: 'draft',
        management_token_hash: input.event.managementTokenHash,
        expires_at: input.event.expiresAt,
      })
      .select('*')
      .single<EventEntity>()

    if (eventErr || !eventRow) {
      throw new RepositoryError('DB_ERROR', `Falha ao criar evento: ${eventErr?.message || 'desconhecido'}`)
    }

    const participantRowsInput = input.participants.map((p) => ({
      event_id: eventRow.id,
      name: p.name,
      phone: p.phone,
      whatsapp_consent_at: p.whatsappConsentAt,
      reveal_token_hash: p.revealTokenHash,
      reveal_token_encrypted: p.revealTokenEncrypted,
      is_organizer: p.isOrganizer,
    }))

    const { data: participantRows, error: partErr } = await this.client
      .from('participants')
      .insert(participantRowsInput)
      .select('*')
      .returns<ParticipantEntity[]>()

    if (partErr || !participantRows) {
      await this.client.from('events').delete().eq('id', eventRow.id)
      if (partErr?.code === '23505') {
        throw new RepositoryError('DUPLICATE_PHONE', 'Existe telefone duplicado entre os participantes.')
      }
      throw new RepositoryError('DB_ERROR', `Falha ao cadastrar participantes: ${partErr?.message || 'desconhecido'}`)
    }

    const restrictionEdges = expandRestrictionIndices(input.restrictions, participantRows)
    let restrictionRows: DrawRestrictionEntity[] = []

    if (restrictionEdges.length > 0) {
      const { data: insertedRestrictions, error: restErr } = await this.client
        .from('draw_restrictions')
        .insert(
          restrictionEdges.map((edge) => ({
            event_id: eventRow.id,
            participant_id: edge.participantId,
            restricted_participant_id: edge.restrictedParticipantId,
          })),
        )
        .select('*')
        .returns<DrawRestrictionEntity[]>()

      if (restErr) {
        await this.client.from('events').delete().eq('id', eventRow.id)
        throw new RepositoryError('DB_ERROR', `Falha ao cadastrar restrições: ${restErr.message}`)
      }
      restrictionRows = insertedRestrictions || []
    }

    return {
      event: eventRow,
      participants: participantRows,
      restrictions: restrictionRows,
      drawResults: [],
      messageLogs: [],
    }
  }

  async findEventByManagementTokenHash(tokenHash: string): Promise<FullEventAggregate | null> {
    const { data: eventRow, error } = await this.client
      .from('events')
      .select('*')
      .eq('management_token_hash', tokenHash)
      .maybeSingle<EventEntity>()

    if (error) {
      throw new RepositoryError('DB_ERROR', `Falha ao buscar evento: ${error.message}`)
    }
    if (!eventRow) return null

    const [participantsRes, restrictionsRes, drawResultsRes, logsRes] = await Promise.all([
      this.client
        .from('participants')
        .select('*')
        .eq('event_id', eventRow.id)
        .order('created_at', { ascending: true })
        .returns<ParticipantEntity[]>(),
      this.client
        .from('draw_restrictions')
        .select('*')
        .eq('event_id', eventRow.id)
        .returns<DrawRestrictionEntity[]>(),
      this.client
        .from('draw_results')
        .select('*')
        .eq('event_id', eventRow.id)
        .returns<DrawResultEntity[]>(),
      this.client
        .from('message_logs')
        .select('*')
        .eq('event_id', eventRow.id)
        .order('created_at', { ascending: true })
        .returns<MessageLogEntity[]>(),
    ])

    return {
      event: eventRow,
      participants: participantsRes.data || [],
      restrictions: restrictionsRes.data || [],
      drawResults: drawResultsRes.data || [],
      messageLogs: logsRes.data || [],
    }
  }

  async findRevealByTokenHash(tokenHash: string): Promise<RevealLookupResult | null> {
    const { data: participant, error } = await this.client
      .from('participants')
      .select('*')
      .eq('reveal_token_hash', tokenHash)
      .maybeSingle<ParticipantEntity>()

    if (error) {
      throw new RepositoryError('DB_ERROR', `Falha ao consultar revelação: ${error.message}`)
    }
    if (!participant) return null

    const [{ data: eventRow }, { data: drawResult }] = await Promise.all([
      this.client.from('events').select('*').eq('id', participant.event_id).single<EventEntity>(),
      this.client
        .from('draw_results')
        .select('*')
        .eq('event_id', participant.event_id)
        .eq('participant_id', participant.id)
        .maybeSingle<DrawResultEntity>(),
    ])

    if (!eventRow) return null

    let drawnParticipant: ParticipantEntity | null = null
    if (drawResult) {
      const { data } = await this.client
        .from('participants')
        .select('*')
        .eq('id', drawResult.drawn_participant_id)
        .eq('event_id', eventRow.id)
        .single<ParticipantEntity>()
      drawnParticipant = data || null
    }

    return {
      event: eventRow,
      participant,
      drawnParticipant,
      drawResult: drawResult || null,
    }
  }

  async markRevealOpened(drawResultId: string): Promise<string> {
    const now = new Date().toISOString()
    const { data, error } = await this.client
      .from('draw_results')
      .update({ revealed_at: now })
      .eq('id', drawResultId)
      .is('revealed_at', null)
      .select('revealed_at')
      .maybeSingle<{ revealed_at: string }>()

    if (error) {
      throw new RepositoryError('DB_ERROR', error.message)
    }
    if (data?.revealed_at) return data.revealed_at

    const { data: existing } = await this.client
      .from('draw_results')
      .select('revealed_at')
      .eq('id', drawResultId)
      .single<{ revealed_at: string | null }>()

    return existing?.revealed_at || now
  }

  async updateEventMetadata(eventId: string, patch: UpdateEventMetadataInput): Promise<EventEntity> {
    const updatePayload: Record<string, unknown> = {}
    if (patch.name !== undefined) updatePayload.name = patch.name
    if (patch.organizerName !== undefined) updatePayload.organizer_name = patch.organizerName
    if (patch.eventDate !== undefined) updatePayload.event_date = patch.eventDate
    if (patch.eventTime !== undefined) updatePayload.event_time = patch.eventTime
    if (patch.location !== undefined) updatePayload.location = patch.location
    if (patch.minGiftValue !== undefined) updatePayload.min_gift_value = patch.minGiftValue
    if (patch.maxGiftValue !== undefined) updatePayload.max_gift_value = patch.maxGiftValue
    if (patch.customMessage !== undefined) updatePayload.custom_message = patch.customMessage
    if (patch.theme !== undefined) updatePayload.theme = patch.theme

    const { data, error } = await this.client
      .from('events')
      .update(updatePayload)
      .eq('id', eventId)
      .eq('status', 'draft')
      .select('*')
      .maybeSingle<EventEntity>()

    if (error) throw new RepositoryError('DB_ERROR', error.message)
    if (!data) throw new RepositoryError('EVENT_ALREADY_DRAWN', 'O evento não pode mais ser editado após o sorteio ou cancelamento.')
    return data
  }

  async addParticipant(eventId: string, participant: CreateParticipantRecordInput): Promise<ParticipantEntity> {
    const { data, error } = await this.client
      .from('participants')
      .insert({
        event_id: eventId,
        name: participant.name,
        phone: participant.phone,
        whatsapp_consent_at: participant.whatsappConsentAt,
        reveal_token_hash: participant.revealTokenHash,
        reveal_token_encrypted: participant.revealTokenEncrypted,
        is_organizer: participant.isOrganizer,
      })
      .select('*')
      .single<ParticipantEntity>()

    if (error) {
      if (error.code === '23505') {
        throw new RepositoryError('DUPLICATE_PHONE', 'Este número de WhatsApp já está cadastrado neste evento.')
      }
      throw new RepositoryError('DB_ERROR', error.message)
    }
    return data
  }

  async removeParticipant(eventId: string, participantId: string): Promise<void> {
    const { error } = await this.client
      .from('participants')
      .delete()
      .eq('id', participantId)
      .eq('event_id', eventId)

    if (error) throw new RepositoryError('DB_ERROR', error.message)
  }

  async replaceRestrictions(
    eventId: string,
    edges: Array<{ participantId: string; restrictedParticipantId: string }>,
  ): Promise<DrawRestrictionEntity[]> {
    const { error: delErr } = await this.client.from('draw_restrictions').delete().eq('event_id', eventId)
    if (delErr) throw new RepositoryError('DB_ERROR', delErr.message)

    if (edges.length === 0) return []
    const { data, error } = await this.client
      .from('draw_restrictions')
      .insert(
        edges.map((e) => ({
          event_id: eventId,
          participant_id: e.participantId,
          restricted_participant_id: e.restrictedParticipantId,
        })),
      )
      .select('*')
      .returns<DrawRestrictionEntity[]>()

    if (error) throw new RepositoryError('DB_ERROR', error.message)
    return data || []
  }

  async executeAtomicDraw(
    eventId: string,
    idempotencyKey: string,
    pairs: DrawPair[],
  ): Promise<{ alreadyDrawn: boolean; drawnAt: string }> {
    const { data, error } = await this.client.rpc('execute_secret_santa_draw', {
      p_event_id: eventId,
      p_idempotency_key: idempotencyKey,
      p_pairs: pairs.map((p) => ({
        participant_id: p.participantId,
        drawn_participant_id: p.drawnParticipantId,
      })),
    })

    if (error) {
      if (error.message.includes('EVENT_ALREADY_DRAWN')) {
        throw new RepositoryError('EVENT_ALREADY_DRAWN', 'O sorteio deste evento já foi realizado.')
      }
      if (error.message.includes('EVENT_CANCELLED')) {
        throw new RepositoryError('EVENT_CANCELLED', 'Este evento foi cancelado.')
      }
      if (error.message.includes('EVENT_EXPIRED')) {
        throw new RepositoryError('EVENT_EXPIRED', 'Este evento expirou.')
      }
      if (error.message.includes('MINIMUM_PARTICIPANTS_REQUIRED')) {
        throw new RepositoryError('MINIMUM_PARTICIPANTS_REQUIRED', 'São necessários pelo menos 3 participantes.')
      }
      if (error.message.includes('RESTRICTION_VIOLATED')) {
        throw new RepositoryError('RESTRICTION_VIOLATED', 'Uma restrição do sorteio foi violada.')
      }
      throw new RepositoryError('DB_ERROR', `Falha ao persistir sorteio: ${error.message}`)
    }

    const res = data as { status: string; drawn_at: string } | null
    return {
      alreadyDrawn: res?.status === 'already_drawn_idempotent',
      drawnAt: res?.drawn_at || new Date().toISOString(),
    }
  }

  async cancelEvent(eventId: string): Promise<EventEntity> {
    const { data, error } = await this.client
      .from('events')
      .update({ status: 'cancelled' })
      .eq('id', eventId)
      .select('*')
      .single<EventEntity>()

    if (error || !data) throw new RepositoryError('DB_ERROR', error?.message || 'Evento não encontrado.')
    return data
  }

  async deleteEvent(eventId: string): Promise<void> {
    const { error } = await this.client.from('events').delete().eq('id', eventId)
    if (error) throw new RepositoryError('DB_ERROR', error.message)
  }

  async upsertMessageLog(input: {
    eventId: string
    participantId: string
    idempotencyKey: string
    channel: MessageChannel
    status: MessageStatus
    providerMessageId?: string | null
    attempts?: number
    errorCode?: string | null
    errorMessage?: string | null
    sentAt?: string | null
  }): Promise<MessageLogEntity> {
    const { data: existing } = await this.client
      .from('message_logs')
      .select('*')
      .eq('event_id', input.eventId)
      .eq('participant_id', input.participantId)
      .maybeSingle<MessageLogEntity>()

    if (existing) {
      return this.updateMessageLogById(existing.id, {
        status: input.status,
        provider_message_id: input.providerMessageId ?? existing.provider_message_id,
        attempts: input.attempts ?? existing.attempts,
        error_code: input.errorCode ?? null,
        error_message: input.errorMessage ?? null,
        sent_at: input.sentAt ?? existing.sent_at,
      })
    }

    const { data, error } = await this.client
      .from('message_logs')
      .insert({
        event_id: input.eventId,
        participant_id: input.participantId,
        idempotency_key: input.idempotencyKey,
        channel: input.channel,
        status: input.status,
        provider_message_id: input.providerMessageId ?? null,
        attempts: input.attempts ?? 0,
        error_code: input.errorCode ?? null,
        error_message: input.errorMessage ?? null,
        sent_at: input.sentAt ?? null,
      })
      .select('*')
      .single<MessageLogEntity>()

    if (error || !data) throw new RepositoryError('DB_ERROR', error?.message || 'Erro ao registrar log de mensagem.')
    return data
  }

  async updateMessageLogById(
    logId: string,
    patch: Partial<{
      status: MessageStatus
      provider_message_id: string | null
      attempts: number
      error_code: string | null
      error_message: string | null
      sent_at: string | null
      delivered_at: string | null
      read_at: string | null
    }>,
  ): Promise<MessageLogEntity> {
    const { data, error } = await this.client
      .from('message_logs')
      .update(patch)
      .eq('id', logId)
      .select('*')
      .single<MessageLogEntity>()

    if (error || !data) throw new RepositoryError('DB_ERROR', error?.message || 'Erro ao atualizar log de mensagem.')
    return data
  }

  async updateMessageStatusFromWebhook(input: {
    providerMessageId: string
    status: 'sent' | 'delivered' | 'read' | 'failed'
    timestampIso: string
    errorCode?: string | null
    errorMessage?: string | null
  }): Promise<{ updated: boolean; duplicate: boolean }> {
    const { data: existing, error } = await this.client
      .from('message_logs')
      .select('*')
      .eq('provider_message_id', input.providerMessageId)
      .maybeSingle<MessageLogEntity>()

    if (error) throw new RepositoryError('DB_ERROR', error.message)
    if (!existing) return { updated: false, duplicate: false }

    // Evita regressão ou processamento duplicado de status
    const rank: Record<string, number> = {
      pending: 0,
      queued: 1,
      failed: 1,
      sent: 2,
      delivered: 3,
      read: 4,
    }
    const currentRank = rank[existing.status] ?? 0
    const nextRank = rank[input.status] ?? 0

    if (existing.status === input.status || (input.status !== 'failed' && currentRank >= nextRank)) {
      return { updated: false, duplicate: true }
    }

    const patch: Record<string, unknown> = { status: input.status }
    if (input.status === 'sent') patch.sent_at = existing.sent_at || input.timestampIso
    if (input.status === 'delivered') {
      patch.sent_at = existing.sent_at || input.timestampIso
      patch.delivered_at = existing.delivered_at || input.timestampIso
    }
    if (input.status === 'read') {
      patch.sent_at = existing.sent_at || input.timestampIso
      patch.delivered_at = existing.delivered_at || input.timestampIso
      patch.read_at = existing.read_at || input.timestampIso
    }
    if (input.status === 'failed') {
      patch.error_code = input.errorCode || 'WEBHOOK_FAILURE'
      patch.error_message = input.errorMessage || 'Falha reportada pelo WhatsApp.'
    }

    await this.client.from('message_logs').update(patch).eq('id', existing.id)
    return { updated: true, duplicate: false }
  }

  async cleanupExpiredEvents(nowIso = new Date().toISOString()): Promise<number> {
    const { data, error } = await this.client
      .from('events')
      .delete()
      .lte('expires_at', nowIso)
      .select('id')

    if (error) throw new RepositoryError('DB_ERROR', error.message)
    return data?.length || 0
  }
}

/**
 * Repositório em memória exclusivo para testes unitários/integrados e execução E2E sem banco externo.
 * Nunca é utilizado em ambiente de produção.
 */
class MemoryEventRepository implements EventRepository {
  private events = new Map<string, EventEntity>()
  private participants = new Map<string, ParticipantEntity>()
  private restrictions = new Map<string, DrawRestrictionEntity>()
  private drawResults = new Map<string, DrawResultEntity>()
  private messageLogs = new Map<string, MessageLogEntity>()
  private drawLocks = new Set<string>()

  clearAll() {
    this.events.clear()
    this.participants.clear()
    this.restrictions.clear()
    this.drawResults.clear()
    this.messageLogs.clear()
    this.drawLocks.clear()
  }

  async createEvent(input: CreateEventRecordInput): Promise<FullEventAggregate> {
    const now = new Date().toISOString()
    const event: EventEntity = {
      id: randomUUID(),
      name: input.event.name,
      organizer_name: input.event.organizerName,
      event_date: input.event.eventDate,
      event_time: input.event.eventTime,
      location: input.event.location,
      min_gift_value: input.event.minGiftValue,
      max_gift_value: input.event.maxGiftValue,
      custom_message: input.event.customMessage,
      theme: input.event.theme,
      status: 'draft',
      management_token_hash: input.event.managementTokenHash,
      draw_idempotency_key: null,
      drawn_at: null,
      created_at: now,
      updated_at: now,
      expires_at: input.event.expiresAt,
    }

    const phones = new Set<string>()
    for (const p of input.participants) {
      if (phones.has(p.phone)) {
        throw new RepositoryError('DUPLICATE_PHONE', 'Existe telefone duplicado entre os participantes.')
      }
      phones.add(p.phone)
    }

    this.events.set(event.id, event)

    const participantRows: ParticipantEntity[] = input.participants.map((p) => {
      const entity: ParticipantEntity = {
        id: randomUUID(),
        event_id: event.id,
        name: p.name,
        phone: p.phone,
        whatsapp_consent_at: p.whatsappConsentAt,
        reveal_token_hash: p.revealTokenHash,
        reveal_token_encrypted: p.revealTokenEncrypted,
        is_organizer: p.isOrganizer,
        created_at: now,
        updated_at: now,
      }
      this.participants.set(entity.id, entity)
      return entity
    })

    const edges = expandRestrictionIndices(input.restrictions, participantRows)
    const restrictionRows: DrawRestrictionEntity[] = edges.map((edge) => {
      const entity: DrawRestrictionEntity = {
        id: randomUUID(),
        event_id: event.id,
        participant_id: edge.participantId,
        restricted_participant_id: edge.restrictedParticipantId,
        created_at: now,
      }
      this.restrictions.set(entity.id, entity)
      return entity
    })

    return {
      event,
      participants: participantRows,
      restrictions: restrictionRows,
      drawResults: [],
      messageLogs: [],
    }
  }

  async findEventByManagementTokenHash(tokenHash: string): Promise<FullEventAggregate | null> {
    const event = Array.from(this.events.values()).find((e) => e.management_token_hash === tokenHash)
    if (!event) return null
    return {
      event: { ...event },
      participants: Array.from(this.participants.values())
        .filter((p) => p.event_id === event.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      restrictions: Array.from(this.restrictions.values()).filter((r) => r.event_id === event.id),
      drawResults: Array.from(this.drawResults.values()).filter((d) => d.event_id === event.id),
      messageLogs: Array.from(this.messageLogs.values()).filter((m) => m.event_id === event.id),
    }
  }

  async findRevealByTokenHash(tokenHash: string): Promise<RevealLookupResult | null> {
    const participant = Array.from(this.participants.values()).find(
      (p) => p.reveal_token_hash === tokenHash,
    )
    if (!participant) return null
    const event = this.events.get(participant.event_id)
    if (!event) return null
    const drawResult =
      Array.from(this.drawResults.values()).find(
        (d) => d.event_id === event.id && d.participant_id === participant.id,
      ) || null
    const drawnParticipant = drawResult
      ? this.participants.get(drawResult.drawn_participant_id) || null
      : null
    return { event, participant, drawnParticipant, drawResult }
  }

  async markRevealOpened(drawResultId: string): Promise<string> {
    const row = this.drawResults.get(drawResultId)
    if (!row) throw new RepositoryError('EVENT_NOT_FOUND', 'Resultado não encontrado.')
    if (!row.revealed_at) {
      row.revealed_at = new Date().toISOString()
    }
    return row.revealed_at
  }

  async updateEventMetadata(eventId: string, patch: UpdateEventMetadataInput): Promise<EventEntity> {
    const event = this.events.get(eventId)
    if (!event) throw new RepositoryError('EVENT_NOT_FOUND', 'Evento não encontrado.')
    if (event.status !== 'draft') {
      throw new RepositoryError('EVENT_ALREADY_DRAWN', 'O evento não pode mais ser editado após o sorteio.')
    }
    const updated: EventEntity = {
      ...event,
      name: patch.name ?? event.name,
      organizer_name: patch.organizerName ?? event.organizer_name,
      event_date: patch.eventDate !== undefined ? patch.eventDate : event.event_date,
      event_time: patch.eventTime !== undefined ? patch.eventTime : event.event_time,
      location: patch.location !== undefined ? patch.location : event.location,
      min_gift_value: patch.minGiftValue !== undefined ? patch.minGiftValue : event.min_gift_value,
      max_gift_value: patch.maxGiftValue !== undefined ? patch.maxGiftValue : event.max_gift_value,
      custom_message: patch.customMessage !== undefined ? patch.customMessage : event.custom_message,
      theme: patch.theme ?? event.theme,
      updated_at: new Date().toISOString(),
    }
    this.events.set(eventId, updated)
    return updated
  }

  async addParticipant(eventId: string, participant: CreateParticipantRecordInput): Promise<ParticipantEntity> {
    const event = this.events.get(eventId)
    if (!event) throw new RepositoryError('EVENT_NOT_FOUND', 'Evento não encontrado.')
    if (event.status !== 'draft') {
      throw new RepositoryError('EVENT_ALREADY_DRAWN', 'Não é possível adicionar participantes após o sorteio.')
    }
    const duplicate = Array.from(this.participants.values()).some(
      (p) => p.event_id === eventId && p.phone === participant.phone,
    )
    if (duplicate) {
      throw new RepositoryError('DUPLICATE_PHONE', 'Este número de WhatsApp já está cadastrado neste evento.')
    }
    const now = new Date().toISOString()
    const entity: ParticipantEntity = {
      id: randomUUID(),
      event_id: eventId,
      name: participant.name,
      phone: participant.phone,
      whatsapp_consent_at: participant.whatsappConsentAt,
      reveal_token_hash: participant.revealTokenHash,
      reveal_token_encrypted: participant.revealTokenEncrypted,
      is_organizer: participant.isOrganizer,
      created_at: now,
      updated_at: now,
    }
    this.participants.set(entity.id, entity)
    return entity
  }

  async removeParticipant(eventId: string, participantId: string): Promise<void> {
    const part = this.participants.get(participantId)
    if (!part || part.event_id !== eventId) return
    this.participants.delete(participantId)
    for (const [id, r] of this.restrictions.entries()) {
      if (r.event_id === eventId && (r.participant_id === participantId || r.restricted_participant_id === participantId)) {
        this.restrictions.delete(id)
      }
    }
  }

  async replaceRestrictions(
    eventId: string,
    edges: Array<{ participantId: string; restrictedParticipantId: string }>,
  ): Promise<DrawRestrictionEntity[]> {
    for (const [id, r] of this.restrictions.entries()) {
      if (r.event_id === eventId) this.restrictions.delete(id)
    }
    const now = new Date().toISOString()
    const inserted: DrawRestrictionEntity[] = edges.map((e) => {
      const entity: DrawRestrictionEntity = {
        id: randomUUID(),
        event_id: eventId,
        participant_id: e.participantId,
        restricted_participant_id: e.restrictedParticipantId,
        created_at: now,
      }
      this.restrictions.set(entity.id, entity)
      return entity
    })
    return inserted
  }

  async executeAtomicDraw(
    eventId: string,
    idempotencyKey: string,
    pairs: DrawPair[],
  ): Promise<{ alreadyDrawn: boolean; drawnAt: string }> {
    if (this.drawLocks.has(eventId)) {
      throw new RepositoryError('CONFLICT', 'Sorteio em andamento para este evento.')
    }
    this.drawLocks.add(eventId)
    try {
      const event = this.events.get(eventId)
      if (!event) throw new RepositoryError('EVENT_NOT_FOUND', 'Evento não encontrado.')
      if (new Date(event.expires_at).getTime() <= Date.now()) {
        throw new RepositoryError('EVENT_EXPIRED', 'Este evento expirou.')
      }
      if (event.status === 'cancelled') {
        throw new RepositoryError('EVENT_CANCELLED', 'Este evento foi cancelado.')
      }
      if (event.status === 'drawn') {
        if (event.draw_idempotency_key && event.draw_idempotency_key === idempotencyKey) {
          return { alreadyDrawn: true, drawnAt: event.drawn_at || event.updated_at }
        }
        throw new RepositoryError('EVENT_ALREADY_DRAWN', 'O sorteio deste evento já foi realizado.')
      }

      const eventParticipants = Array.from(this.participants.values()).filter((p) => p.event_id === eventId)
      if (eventParticipants.length < 3) {
        throw new RepositoryError('MINIMUM_PARTICIPANTS_REQUIRED', 'São necessários pelo menos 3 participantes.')
      }
      if (pairs.length !== eventParticipants.length) {
        throw new RepositoryError('DB_ERROR', 'Quantidade de pares inválida.')
      }

      const now = new Date().toISOString()
      for (const pair of pairs) {
        if (pair.participantId === pair.drawnParticipantId) {
          throw new RepositoryError('DB_ERROR', 'Auto-sorteio proibido.')
        }
        const entity: DrawResultEntity = {
          id: randomUUID(),
          event_id: eventId,
          participant_id: pair.participantId,
          drawn_participant_id: pair.drawnParticipantId,
          revealed_at: null,
          created_at: now,
        }
        this.drawResults.set(entity.id, entity)
      }

      event.status = 'drawn'
      event.drawn_at = now
      event.draw_idempotency_key = idempotencyKey
      event.updated_at = now
      return { alreadyDrawn: false, drawnAt: now }
    } finally {
      this.drawLocks.delete(eventId)
    }
  }

  async cancelEvent(eventId: string): Promise<EventEntity> {
    const event = this.events.get(eventId)
    if (!event) throw new RepositoryError('EVENT_NOT_FOUND', 'Evento não encontrado.')
    event.status = 'cancelled'
    event.updated_at = new Date().toISOString()
    return event
  }

  async deleteEvent(eventId: string): Promise<void> {
    this.events.delete(eventId)
    for (const [id, p] of this.participants.entries()) if (p.event_id === eventId) this.participants.delete(id)
    for (const [id, r] of this.restrictions.entries()) if (r.event_id === eventId) this.restrictions.delete(id)
    for (const [id, d] of this.drawResults.entries()) if (d.event_id === eventId) this.drawResults.delete(id)
    for (const [id, m] of this.messageLogs.entries()) if (m.event_id === eventId) this.messageLogs.delete(id)
  }

  async upsertMessageLog(input: {
    eventId: string
    participantId: string
    idempotencyKey: string
    channel: MessageChannel
    status: MessageStatus
    providerMessageId?: string | null
    attempts?: number
    errorCode?: string | null
    errorMessage?: string | null
    sentAt?: string | null
  }): Promise<MessageLogEntity> {
    const existing = Array.from(this.messageLogs.values()).find(
      (m) => m.event_id === input.eventId && m.participant_id === input.participantId,
    )
    const now = new Date().toISOString()
    if (existing) {
      return this.updateMessageLogById(existing.id, {
        status: input.status,
        provider_message_id: input.providerMessageId ?? existing.provider_message_id,
        attempts: input.attempts ?? existing.attempts,
        error_code: input.errorCode ?? null,
        error_message: input.errorMessage ?? null,
        sent_at: input.sentAt ?? existing.sent_at,
      })
    }

    const log: MessageLogEntity = {
      id: randomUUID(),
      event_id: input.eventId,
      participant_id: input.participantId,
      provider_message_id: input.providerMessageId ?? null,
      idempotency_key: input.idempotencyKey,
      channel: input.channel,
      status: input.status,
      attempts: input.attempts ?? 0,
      error_code: input.errorCode ?? null,
      error_message: input.errorMessage ?? null,
      sent_at: input.sentAt ?? null,
      delivered_at: null,
      read_at: null,
      created_at: now,
      updated_at: now,
    }
    this.messageLogs.set(log.id, log)
    return log
  }

  async updateMessageLogById(
    logId: string,
    patch: Partial<{
      status: MessageStatus
      provider_message_id: string | null
      attempts: number
      error_code: string | null
      error_message: string | null
      sent_at: string | null
      delivered_at: string | null
      read_at: string | null
    }>,
  ): Promise<MessageLogEntity> {
    const existing = this.messageLogs.get(logId)
    if (!existing) throw new RepositoryError('DB_ERROR', 'Log não encontrado.')
    const updated: MessageLogEntity = {
      ...existing,
      ...patch,
      updated_at: new Date().toISOString(),
    }
    this.messageLogs.set(logId, updated)
    return updated
  }

  async updateMessageStatusFromWebhook(input: {
    providerMessageId: string
    status: 'sent' | 'delivered' | 'read' | 'failed'
    timestampIso: string
    errorCode?: string | null
    errorMessage?: string | null
  }): Promise<{ updated: boolean; duplicate: boolean }> {
    const existing = Array.from(this.messageLogs.values()).find(
      (m) => m.provider_message_id === input.providerMessageId,
    )
    if (!existing) return { updated: false, duplicate: false }

    const rank: Record<string, number> = {
      pending: 0,
      queued: 1,
      failed: 1,
      sent: 2,
      delivered: 3,
      read: 4,
    }
    const currentRank = rank[existing.status] ?? 0
    const nextRank = rank[input.status] ?? 0

    if (existing.status === input.status || (input.status !== 'failed' && currentRank >= nextRank)) {
      return { updated: false, duplicate: true }
    }

    existing.status = input.status
    if (input.status === 'sent') existing.sent_at = existing.sent_at || input.timestampIso
    if (input.status === 'delivered') {
      existing.sent_at = existing.sent_at || input.timestampIso
      existing.delivered_at = existing.delivered_at || input.timestampIso
    }
    if (input.status === 'read') {
      existing.sent_at = existing.sent_at || input.timestampIso
      existing.delivered_at = existing.delivered_at || input.timestampIso
      existing.read_at = existing.read_at || input.timestampIso
    }
    if (input.status === 'failed') {
      existing.error_code = input.errorCode || 'WEBHOOK_FAILURE'
      existing.error_message = input.errorMessage || 'Falha reportada pelo WhatsApp.'
    }
    existing.updated_at = new Date().toISOString()
    return { updated: true, duplicate: false }
  }

  async cleanupExpiredEvents(nowIso = new Date().toISOString()): Promise<number> {
    const cutoff = new Date(nowIso).getTime()
    let deleted = 0
    for (const [id, ev] of this.events.entries()) {
      if (new Date(ev.expires_at).getTime() <= cutoff) {
        await this.deleteEvent(id)
        deleted++
      }
    }
    return deleted
  }
}

function expandRestrictionIndices(
  restrictions: CreateEventRecordInput['restrictions'],
  participants: ParticipantEntity[],
): Array<{ participantId: string; restrictedParticipantId: string }> {
  const seen = new Set<string>()
  const edges: Array<{ participantId: string; restrictedParticipantId: string }> = []

  const pushEdge = (giverIdx: number, receiverIdx: number) => {
    const giver = participants[giverIdx]
    const receiver = participants[receiverIdx]
    if (!giver || !receiver || giver.id === receiver.id) return
    const key = `${giver.id}::${receiver.id}`
    if (seen.has(key)) return
    seen.add(key)
    edges.push({ participantId: giver.id, restrictedParticipantId: receiver.id })
  }

  for (const r of restrictions) {
    pushEdge(r.giverIndex, r.receiverIndex)
    if (r.reciprocal) {
      pushEdge(r.receiverIndex, r.giverIndex)
    }
  }
  return edges
}

let cachedSupabaseRepo: SupabaseEventRepository | null = null
let devMemoryWarningLogged = false

const globalStore = globalThis as typeof globalThis & {
  __amigoSecretoMemoryRepo?: MemoryEventRepository
}
const memoryRepoInstance = (globalStore.__amigoSecretoMemoryRepo ??= new MemoryEventRepository())

function isConfiguredValue(val: string | undefined, placeholder: string): val is string {
  const trimmed = val?.trim()
  return Boolean(trimmed && !trimmed.includes(placeholder))
}

export function getMemoryRepositoryForTest(): MemoryEventRepository {
  return memoryRepoInstance
}

export function getEventRepository(): EventRepository {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (
    isConfiguredValue(url, 'seu-projeto.supabase.co') &&
    isConfiguredValue(key, 'sua-service-role-key-aqui')
  ) {
    if (!cachedSupabaseRepo) {
      const client = createClient(url.trim(), key.trim(), {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      cachedSupabaseRepo = new SupabaseEventRepository(client)
    }
    return cachedSupabaseRepo
  }

  if (process.env.NODE_ENV !== 'production') {
    if (!devMemoryWarningLogged && process.env.VITEST !== 'true') {
      devMemoryWarningLogged = true
      console.warn(
        '[Dev] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY não configurados — utilizando armazenamento em memória local para desenvolvimento.',
      )
    }
    return memoryRepoInstance
  }

  throw createError({
    statusCode: 503,
    statusMessage: 'Serviço indisponível',
    message: 'Supabase não configurado: defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no servidor.',
  })
}
