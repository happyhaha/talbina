import { SessionData, UserId, ActivityId } from '@/domain/types'
import { AUTO_LIMIT_MS } from '@/domain/constants'

interface CreateSessionInput {
  userId: UserId
  activityId: ActivityId
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function createSession(input: CreateSessionInput): SessionData {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    activityId: input.activityId,
    startedAt: now,
    stoppedAt: null,
    durationMs: null,
    date: formatDate(now),
  }
}

export function stopSession(session: SessionData): SessionData {
  if (session.stoppedAt !== null) {
    throw new Error('Сессия уже завершена')
  }

  const now = new Date()
  const rawDuration = now.getTime() - session.startedAt.getTime()
  const durationMs = Math.min(rawDuration, AUTO_LIMIT_MS)

  return {
    ...session,
    stoppedAt: now,
    durationMs,
  }
}

export function getElapsedMs(session: SessionData): number {
  if (session.durationMs !== null) {
    return session.durationMs
  }
  return new Date().getTime() - session.startedAt.getTime()
}

export function isExpired(session: SessionData): boolean {
  if (session.stoppedAt !== null) {
    return false
  }
  return getElapsedMs(session) > AUTO_LIMIT_MS
}
