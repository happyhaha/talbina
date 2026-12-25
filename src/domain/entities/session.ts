import { SessionData, UserId, ActivityId } from '@/domain/types'
import { AUTO_LIMIT_MS } from '@/domain/constants'
import { formatLocalDate } from '@/domain/utils/local-date'

interface CreateSessionInput {
  userId: UserId
  activityId?: ActivityId | null
}

function formatDate(date: Date): string {
  return formatLocalDate(date)
}

export function createSession(input: CreateSessionInput): SessionData {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    activityId: input.activityId ?? null,
    startedAt: now,
    stoppedAt: null,
    durationMs: null,
    pausedAt: null,
    totalPausedMs: 0,
    date: formatDate(now),
    deletedAt: null,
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

interface ManualSessionInput {
  userId: UserId
  activityId?: ActivityId | null
  date: string // 'YYYY-MM-DD'
  durationMs: number
}

export function createManualSession(input: ManualSessionInput): SessionData {
  if (input.durationMs <= 0) {
    throw new Error('Длительность должна быть больше нуля')
  }
  const startedAt = new Date(`${input.date}T12:00:00.000Z`)
  if (Number.isNaN(startedAt.getTime())) {
    throw new Error('Некорректная дата')
  }
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    activityId: input.activityId ?? null,
    startedAt,
    stoppedAt: new Date(startedAt.getTime() + input.durationMs),
    durationMs: input.durationMs,
    pausedAt: null,
    totalPausedMs: 0,
    date: input.date,
    deletedAt: null,
    updatedAt: new Date(),
  }
}

interface UpdateSessionPatch {
  date?: string
  durationMs?: number
}

export function updateSession(session: SessionData, patch: UpdateSessionPatch): SessionData {
  if (session.stoppedAt === null) {
    throw new Error('Сессия ещё идёт')
  }

  const durationMs = patch.durationMs ?? session.durationMs ?? 0
  if (durationMs <= 0) {
    throw new Error('Длительность должна быть больше нуля')
  }

  let startedAt = session.startedAt
  let date = session.date
  if (patch.date !== undefined && patch.date !== session.date) {
    startedAt = new Date(`${patch.date}T12:00:00.000Z`)
    if (Number.isNaN(startedAt.getTime())) {
      throw new Error('Некорректная дата')
    }
    date = patch.date
  }

  return {
    ...session,
    startedAt,
    stoppedAt: new Date(startedAt.getTime() + durationMs),
    durationMs,
    pausedAt: null,
    totalPausedMs: 0,
    date,
    updatedAt: new Date(),
  }
}

export function softDeleteSession(session: SessionData, now = new Date()): SessionData {
  return {
    ...session,
    deletedAt: now,
    updatedAt: now,
  }
}

export function restoreSession(session: SessionData, now = new Date()): SessionData {
  return {
    ...session,
    deletedAt: null,
    updatedAt: now,
  }
}
