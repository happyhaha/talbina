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
    pausedAt: null,
    totalPausedMs: 0,
    date: formatDate(now),
    updatedAt: now,
  }
}

export function pauseSession(session: SessionData): SessionData {
  if (session.stoppedAt !== null) throw new Error('Сессия уже завершена')
  if (session.pausedAt !== null) throw new Error('Сессия уже на паузе')
  const now = new Date()
  return { ...session, pausedAt: now, updatedAt: now }
}

export function resumeSession(session: SessionData): SessionData {
  if (session.pausedAt === null) throw new Error('Сессия не на паузе')
  const now = new Date()
  const pauseDuration = now.getTime() - session.pausedAt.getTime()
  return { ...session, pausedAt: null, totalPausedMs: session.totalPausedMs + pauseDuration, updatedAt: now }
}

export function stopSession(session: SessionData): SessionData {
  if (session.stoppedAt !== null) {
    throw new Error('Сессия уже завершена')
  }

  const now = new Date()
  let totalPausedMs = session.totalPausedMs
  if (session.pausedAt !== null) {
    totalPausedMs += now.getTime() - session.pausedAt.getTime()
  }
  const rawDuration = now.getTime() - session.startedAt.getTime() - totalPausedMs
  const durationMs = Math.min(rawDuration, AUTO_LIMIT_MS)

  return {
    ...session,
    stoppedAt: now,
    durationMs,
    pausedAt: null,
    totalPausedMs,
    updatedAt: now,
  }
}

export function getElapsedMs(session: SessionData): number {
  if (session.durationMs !== null) {
    return session.durationMs
  }
  const now = new Date().getTime()
  const currentPauseMs = session.pausedAt ? now - session.pausedAt.getTime() : 0
  const elapsed = now - session.startedAt.getTime() - session.totalPausedMs - currentPauseMs
  return Math.min(elapsed, AUTO_LIMIT_MS)
}

export function isExpired(session: SessionData): boolean {
  if (session.stoppedAt !== null) {
    return false
  }
  const now = new Date().getTime()
  const currentPauseMs = session.pausedAt ? now - session.pausedAt.getTime() : 0
  const activeMs = now - session.startedAt.getTime() - session.totalPausedMs - currentPauseMs
  return activeMs >= AUTO_LIMIT_MS
}
