import { SessionData, UserId, ActivityId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { createSession } from '@/domain/entities/session'

interface StartTimerInput {
  userId: UserId
  activityId?: ActivityId | null
}

export async function startTimer(
  sessionRepo: SessionRepository,
  input: StartTimerInput
): Promise<SessionData> {
  const active = await sessionRepo.getActive(input.userId)
  if (active) {
    throw new Error('У вас уже есть активная сессия')
  }

  const session = createSession({
    userId: input.userId,
    activityId: input.activityId ?? null,
  })
  await sessionRepo.save(session)
  return session
}
