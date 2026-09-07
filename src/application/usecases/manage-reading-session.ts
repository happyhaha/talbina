import { SessionData, UserId, ActivityId, BookId, SessionId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { createManualSession, updateSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

interface AddReadingSessionInput {
  userId: UserId
  activityId: ActivityId
  bookId: BookId
  date: string
  durationMs: number
  startPage: number
  endPage: number
  comment: string | null
}

export async function addReadingSession(
  sessionRepo: SessionRepository,
  input: AddReadingSessionInput,
): Promise<SessionData> {
  const session = createManualSession({
    userId: input.userId,
    activityId: input.activityId,
    date: input.date,
    durationMs: input.durationMs,
  })
  const details = createReadingDetails({
    sessionId: session.id,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment,
  })
  await sessionRepo.save(session)
  await sessionRepo.saveReadingDetails(details)
  return session
}

interface EditReadingSessionInput {
  sessionId: SessionId
  bookId: BookId
  date?: string
  durationMs: number
  startPage: number
  endPage: number
  comment: string | null
}

export async function editReadingSession(
  sessionRepo: SessionRepository,
  input: EditReadingSessionInput,
): Promise<void> {
  const session = await sessionRepo.getById(input.sessionId)
  if (!session) {
    throw new Error('Сессия не найдена')
  }
  const updated = updateSession(session, { date: input.date, durationMs: input.durationMs })
  const details = createReadingDetails({
    sessionId: input.sessionId,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment,
  })
  await sessionRepo.save(updated)
  await sessionRepo.saveReadingDetails(details)
}

export async function deleteReadingSession(
  sessionRepo: SessionRepository,
  sessionId: SessionId,
): Promise<void> {
  await sessionRepo.delete(sessionId)
}
