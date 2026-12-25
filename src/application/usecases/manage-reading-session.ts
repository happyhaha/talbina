import { SessionData, UserId, ActivityId, BookId, SessionId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { createManualSession, updateSession, softDeleteSession } from '@/domain/entities/session'
import { createReadingDetails, softDeleteReadingDetails } from '@/domain/entities/reading-details'
import { recalculateBookCurrentPageUseCase } from '@/application/usecases/manage-book'

interface AddReadingSessionInput {
  userId: UserId
  activityId?: ActivityId | null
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
  bookRepo?: BookRepository,
): Promise<SessionData> {
  const session = createManualSession({
    userId: input.userId,
    activityId: input.activityId ?? null,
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
  if (bookRepo) {
    await recalculateBookCurrentPageUseCase(bookRepo, sessionRepo, input.bookId)
  }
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
  bookRepo?: BookRepository,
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
  if (bookRepo) {
    await recalculateBookCurrentPageUseCase(bookRepo, sessionRepo, input.bookId)
  }
}

export async function deleteReadingSession(
  sessionRepo: SessionRepository,
  sessionId: SessionId,
  bookRepo?: BookRepository,
): Promise<void> {
  const session = await sessionRepo.getById(sessionId)
  if (!session) {
    await sessionRepo.delete(sessionId)
    return
  }

  const now = new Date()
  const details = await sessionRepo.getReadingDetails(sessionId)
  if (details) {
    await sessionRepo.saveReadingDetails(softDeleteReadingDetails(details, now))
  }
  await sessionRepo.save(softDeleteSession(session, now))

  if (bookRepo && details?.bookId) {
    await recalculateBookCurrentPageUseCase(bookRepo, sessionRepo, details.bookId)
  }
}
