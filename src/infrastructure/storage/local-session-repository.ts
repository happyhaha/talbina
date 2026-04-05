import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'
import { db } from './db'

function toSessionData(record: any): SessionData {
  return {
    ...record,
    startedAt: new Date(record.startedAt),
    stoppedAt: record.stoppedAt ? new Date(record.stoppedAt) : null,
  }
}

function toSessionRecord(data: SessionData) {
  return {
    ...data,
    startedAt: data.startedAt.toISOString(),
    stoppedAt: data.stoppedAt?.toISOString() ?? null,
    synced: false,
  }
}

export class LocalSessionRepository implements SessionRepository {
  async getActive(userId: UserId): Promise<SessionData | null> {
    const allForUser = await db.sessions.where('userId').equals(userId).toArray()
    const active = allForUser.find((r) => r.stoppedAt === null)
    return active ? toSessionData(active) : null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const record = await db.sessions.get(id)
    return record ? toSessionData(record) : null
  }

  async getByDateRange(userId: UserId, from: string, to: string): Promise<SessionData[]> {
    const records = await db.sessions
      .where('userId')
      .equals(userId)
      .filter((r) => r.date >= from && r.date <= to)
      .toArray()
    return records.map(toSessionData)
  }

  async getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]> {
    const records = await db.sessions
      .where('activityId')
      .equals(activityId)
      .filter((r) => r.date >= from && r.date <= to)
      .toArray()
    return records.map(toSessionData)
  }

  async save(session: SessionData): Promise<void> {
    await db.sessions.put(toSessionRecord(session))
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    await db.readingDetails.put({ ...details, synced: false })
  }

  async getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null> {
    const record = await db.readingDetails.get(sessionId)
    if (!record) return null
    const { synced, ...details } = record
    return details
  }

  async getReadingDetailsByDateRange(userId: UserId, from: string, to: string): Promise<ReadingDetailsData[]> {
    const sessions = await this.getByDateRange(userId, from, to)
    const sessionIds = sessions.map((s) => s.id)
    if (sessionIds.length === 0) return []
    const records = await db.readingDetails.where('sessionId').anyOf(sessionIds).toArray()
    return records.map(({ synced, ...details }) => details)
  }
}
