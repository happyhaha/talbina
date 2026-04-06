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
  const elapsed = new Date().getTime() - session.startedAt.getTime()
  return Math.min(elapsed, AUTO_LIMIT_MS)
}

export function isExpired(session: SessionData): boolean {
  if (session.stoppedAt !== null) {
    return false
  }
  const elapsed = new Date().getTime() - session.startedAt.getTime()
  return elapsed >= AUTO_LIMIT_MS
}
