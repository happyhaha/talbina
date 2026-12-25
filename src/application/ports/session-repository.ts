import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'

export interface SessionRepository {
  getActive(userId: UserId): Promise<SessionData | null>
  getById(id: SessionId): Promise<SessionData | null>
  getByDateRange(userId: UserId, from: string, to: string, includeDeleted?: boolean): Promise<SessionData[]>
  getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]>
  save(session: SessionData): Promise<void>
  saveReadingDetails(details: ReadingDetailsData): Promise<void>
  getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null>
  getReadingDetailsByDateRange(userId: UserId, from: string, to: string, includeDeleted?: boolean): Promise<ReadingDetailsData[]>
  delete(sessionId: SessionId): Promise<void>
}
