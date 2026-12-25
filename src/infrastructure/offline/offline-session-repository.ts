import { SessionRepository } from '@/application/ports/session-repository'
import {
  SessionData,
  SessionId,
  UserId,
  ActivityId,
  ReadingDetailsData,
} from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineSessionRepository implements SessionRepository {
  constructor(
    private store: LocalStore,
    private sync: SyncWorker,
  ) {}

  async getActive(userId: UserId): Promise<SessionData | null> {
    const sessions = await this.store.getByIndex('sessions', 'by-user', userId)
    return sessions.find((s) => s.stoppedAt === null && !s.deletedAt) ?? null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const got = await this.store.get('sessions', id)
    return got ?? null
  }

  async getByDateRange(
    userId: UserId,
    from: string,
    to: string,
    includeDeleted = false,
  ): Promise<SessionData[]> {
    const userSessions = await this.store.getByIndex('sessions', 'by-user', userId)
    return userSessions.filter((s) => (includeDeleted || !s.deletedAt) && s.date >= from && s.date <= to)
  }

  async getByActivity(
    activityId: ActivityId,
    from: string,
    to: string,
  ): Promise<SessionData[]> {
    const list = await this.store.getByIndex('sessions', 'by-activity', activityId)
    return list.filter((s) => !s.deletedAt && s.date >= from && s.date <= to)
  }

  async save(session: SessionData): Promise<void> {
    await this.store.put('sessions', session)
    await this.store.put(
      'pending_writes',
      createPendingWrite('session.save', session),
    )
    void this.sync.flush()
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    await this.store.put('reading_details', details)
    await this.store.put(
      'pending_writes',
      createPendingWrite('session.saveReadingDetails', details),
    )
    void this.sync.flush()
  }

  async getReadingDetails(
    sessionId: SessionId,
  ): Promise<ReadingDetailsData | null> {
    const got = await this.store.get('reading_details', sessionId)
    return got ?? null
  }

  async getReadingDetailsByDateRange(
    userId: UserId,
    from: string,
    to: string,
    includeDeleted = false,
  ): Promise<ReadingDetailsData[]> {
    const sessions = await this.getByDateRange(userId, from, to, includeDeleted)
    const ids = new Set(sessions.map((s) => s.id))
    const all = await this.store.getAll('reading_details')
    return all.filter((d) => ids.has(d.sessionId) && (includeDeleted || !d.deletedAt))
  }

  async delete(sessionId: SessionId): Promise<void> {
    await this.store.delete('sessions', sessionId)
    await this.store.delete('reading_details', sessionId)
    await this.store.put(
      'pending_writes',
      createPendingWrite('session.delete', sessionId),
    )
    void this.sync.flush()
  }
}
