import { SessionData, UserId, BookId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { stopSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

interface StopTimerInput {
  userId: UserId
  readingDetails?: {
    bookId: BookId
    endPage: number
    comment: string | null
  }
}

export async function stopTimer(
  sessionRepo: SessionRepository,
  input: StopTimerInput
): Promise<SessionData> {
  const active = await sessionRepo.getActive(input.userId)
  if (!active) {
    throw new Error('У вас нет активной сессии')
  }

  const stopped = stopSession(active)
  await sessionRepo.save(stopped)

  if (input.readingDetails) {
    const existingDetails = await sessionRepo.getReadingDetails(active.id)
    if (existingDetails) {
      const details = createReadingDetails({
        sessionId: active.id,
        bookId: input.readingDetails.bookId,
        startPage: existingDetails.startPage,
        endPage: input.readingDetails.endPage,
        comment: input.readingDetails.comment,
      })
      await sessionRepo.saveReadingDetails(details)
    }
  }

  return stopped
}
