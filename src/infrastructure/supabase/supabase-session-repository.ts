import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): SessionData {
  return {
    id: row.id, userId: row.user_id, activityId: row.activity_id ?? null,
    startedAt: new Date(row.started_at), stoppedAt: row.stopped_at ? new Date(row.stopped_at) : null,
    durationMs: row.duration_ms, date: row.date,
    pausedAt: row.paused_at ? new Date(row.paused_at) : null,
    totalPausedMs: row.total_paused_ms ?? 0,
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
    updatedAt: new Date(row.updated_at),
  }
}

function toRow(data: SessionData) {
  return {
    id: data.id, user_id: data.userId, activity_id: data.activityId ?? null,
    started_at: data.startedAt.toISOString(), stopped_at: data.stoppedAt?.toISOString() ?? null,
    duration_ms: data.durationMs, date: data.date,
    paused_at: data.pausedAt?.toISOString() ?? null,
    total_paused_ms: data.totalPausedMs,
    deleted_at: data.deletedAt?.toISOString() ?? null,
    updated_at: data.updatedAt.toISOString(),
  }
}

export class SupabaseSessionRepository implements SessionRepository {
  async getActive(userId: UserId): Promise<SessionData | null> {
    const { data, error } = await supabase
      .from('activity_sessions')
      .select('*')
      .eq('user_id', userId)
      .is('stopped_at', null)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const { data, error } = await supabase.from('activity_sessions').select('*').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async getByDateRange(userId: UserId, from: string, to: string, includeDeleted = false): Promise<SessionData[]> {
    const PAGE_SIZE = 1000
    const results: SessionData[] = []
    let offset = 0

    while (true) {
      let query = supabase
        .from('activity_sessions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', from)
        .lte('date', to)
      if (!includeDeleted) {
        query = query.is('deleted_at', null)
      }
      const { data, error } = await query
        .order('id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1)
      if (error) throw error
      const batch = data ?? []
      results.push(...batch.map(toData))
      if (batch.length < PAGE_SIZE) break
      offset += PAGE_SIZE
    }

    return results
  }

  async getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]> {
    const { data, error } = await supabase
      .from('activity_sessions')
      .select('*')
      .eq('activity_id', activityId)
      .gte('date', from)
      .lte('date', to)
      .is('deleted_at', null)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async save(session: SessionData): Promise<void> {
    const { error } = await supabase.from('activity_sessions').upsert(toRow(session))
    if (error) throw error
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    const { error } = await supabase.from('reading_details').upsert({
      session_id: details.sessionId, book_id: details.bookId,
      start_page: details.startPage, end_page: details.endPage, comment: details.comment,
      deleted_at: details.deletedAt?.toISOString() ?? null,
      updated_at: details.updatedAt.toISOString(),
    })
    if (error) throw error
  }

  async getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null> {
    const { data, error } = await supabase.from('reading_details').select('*').eq('session_id', sessionId).maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      sessionId: data.session_id, bookId: data.book_id, startPage: data.start_page, endPage: data.end_page, comment: data.comment,
      deletedAt: data.deleted_at ? new Date(data.deleted_at) : null,
      updatedAt: new Date(data.updated_at),
    }
  }

  async delete(sessionId: SessionId): Promise<void> {
    const { error } = await supabase.from('activity_sessions').delete().eq('id', sessionId)
    if (error) throw error
  }

  async getReadingDetailsByDateRange(userId: UserId, from: string, to: string, includeDeleted = false): Promise<ReadingDetailsData[]> {
    const PAGE_SIZE = 1000
    const results: ReadingDetailsData[] = []
    let offset = 0

    while (true) {
      let query = supabase
        .from('reading_details')
        .select('session_id, book_id, start_page, end_page, comment, deleted_at, updated_at, activity_sessions!inner(user_id, date, deleted_at)')
        .eq('activity_sessions.user_id', userId)
        .gte('activity_sessions.date', from)
        .lte('activity_sessions.date', to)
      if (!includeDeleted) {
        query = query.is('deleted_at', null).is('activity_sessions.deleted_at', null)
      }
      const { data, error } = await query
        .order('session_id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1)
      if (error) throw error
      const batch = data ?? []
      results.push(...batch.map((row) => ({
        sessionId: row.session_id,
        bookId: row.book_id,
        startPage: row.start_page,
        endPage: row.end_page,
        comment: row.comment,
        deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
        updatedAt: new Date(row.updated_at),
      })))
      if (batch.length < PAGE_SIZE) break
      offset += PAGE_SIZE
    }

    return results
  }
}
