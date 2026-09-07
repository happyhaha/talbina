import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createSession, stopSession, getElapsedMs, isExpired, pauseSession, resumeSession, createManualSession, updateSession } from '@/domain/entities/session'
import { AUTO_LIMIT_MS } from '@/domain/constants'

describe('Session', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('createSession', () => {
    it('creates an active session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      expect(session.startedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
      expect(session.stoppedAt).toBeNull()
      expect(session.durationMs).toBeNull()
      expect(session.date).toBe('2026-04-05')
      expect(session.id).toBeDefined()
    })
  })

  describe('pauseSession', () => {
    it('sets pausedAt on active session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      expect(paused.pausedAt).toEqual(new Date('2026-04-05T10:30:00Z'))
      expect(paused.totalPausedMs).toBe(0)
    })

    it('throws if already paused', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      expect(() => pauseSession(paused)).toThrow('уже на паузе')
    })

    it('throws if session is stopped', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const stopped = stopSession(session)

      expect(() => pauseSession(stopped)).toThrow('уже завершена')
    })
  })

  describe('resumeSession', () => {
    it('accumulates pause duration and clears pausedAt', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      vi.setSystemTime(new Date('2026-04-05T10:35:00Z'))
      const resumed = resumeSession(paused)

      expect(resumed.totalPausedMs).toBe(5 * 60 * 1000)
      expect(resumed.pausedAt).toBeNull()
    })

    it('throws if not paused', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      expect(() => resumeSession(session)).toThrow('не на паузе')
    })

    it('accumulates multiple pauses', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // First pause: 5 minutes
      vi.setSystemTime(new Date('2026-04-05T10:10:00Z'))
      const paused1 = pauseSession(session)

      vi.setSystemTime(new Date('2026-04-05T10:15:00Z'))
      const resumed1 = resumeSession(paused1)

      // Second pause: 10 minutes
      vi.setSystemTime(new Date('2026-04-05T10:20:00Z'))
      const paused2 = pauseSession(resumed1)

      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const resumed2 = resumeSession(paused2)

      expect(resumed2.totalPausedMs).toBe(15 * 60 * 1000)
    })
  })

  describe('stopSession', () => {
    it('stops an active session and records duration', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T11:30:00Z'))
      const stopped = stopSession(session)

      expect(stopped.stoppedAt).toEqual(new Date('2026-04-05T11:30:00Z'))
      expect(stopped.durationMs).toBe(90 * 60 * 1000)
    })

    it('throws if session is already stopped', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(session)

      expect(() => stopSession(stopped)).toThrow('уже завершена')
    })

    it('subtracts paused time from duration', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // Pause for 10 minutes
      vi.setSystemTime(new Date('2026-04-05T10:10:00Z'))
      const paused = pauseSession(session)

      vi.setSystemTime(new Date('2026-04-05T10:20:00Z'))
      const resumed = resumeSession(paused)

      // Stop at 60 minutes total from start
      vi.setSystemTime(new Date('2026-04-05T11:00:00Z'))
      const stopped = stopSession(resumed)

      // 60min total - 10min paused = 50min
      expect(stopped.durationMs).toBe(50 * 60 * 1000)
    })

    it('handles stop while paused — includes current pause in totalPausedMs', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // Pause at 30 minutes
      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      // Stop at 45 minutes (still paused — 15min pause duration)
      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      const stopped = stopSession(paused)

      // 45min total - 15min paused = 30min duration
      expect(stopped.durationMs).toBe(30 * 60 * 1000)
      expect(stopped.totalPausedMs).toBe(15 * 60 * 1000)
      expect(stopped.pausedAt).toBeNull()
    })
  })

  describe('getElapsedMs', () => {
    it('returns elapsed time for active session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      expect(getElapsedMs(session)).toBe(45 * 60 * 1000)
    })

    it('returns duration for stopped session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      const stopped = stopSession(session)

      vi.setSystemTime(new Date('2026-04-05T12:00:00Z'))
      expect(getElapsedMs(stopped)).toBe(45 * 60 * 1000)
    })

    it('subtracts totalPausedMs from elapsed time', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // Pause for 5 minutes
      vi.setSystemTime(new Date('2026-04-05T10:05:00Z'))
      const paused = pauseSession(session)

      vi.setSystemTime(new Date('2026-04-05T10:10:00Z'))
      const resumed = resumeSession(paused)

      // At 10:45 — 45min total from start, 5min paused = 40min active
      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      expect(getElapsedMs(resumed)).toBe(40 * 60 * 1000)
    })

    it('freezes elapsed time while paused', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // Pause at 30 minutes
      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      // Time advances to 60 minutes — but active elapsed should still be 30min
      vi.setSystemTime(new Date('2026-04-05T11:00:00Z'))
      expect(getElapsedMs(paused)).toBe(30 * 60 * 1000)

      // Time advances to 120 minutes — still 30min
      vi.setSystemTime(new Date('2026-04-05T12:00:00Z'))
      expect(getElapsedMs(paused)).toBe(30 * 60 * 1000)
    })
  })

  describe('isExpired', () => {
    it('returns false for session under limit', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T12:00:00Z'))

      expect(isExpired(session)).toBe(false)
    })

    it('returns true for session over 3 hours', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T13:01:00Z'))

      expect(isExpired(session)).toBe(true)
    })

    it('returns false for stopped sessions', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(session)

      vi.setSystemTime(new Date('2026-04-05T20:00:00Z'))
      expect(isExpired(stopped)).toBe(false)
    })

    it('does not count paused time toward expiration', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      // Pause for 1 hour
      vi.setSystemTime(new Date('2026-04-05T10:30:00Z'))
      const paused = pauseSession(session)

      vi.setSystemTime(new Date('2026-04-05T11:30:00Z'))
      const resumed = resumeSession(paused)

      // At 3.5h total from start (2.5h active) — not expired
      vi.setSystemTime(new Date('2026-04-05T13:30:00Z'))
      expect(isExpired(resumed)).toBe(false)

      // At 4h total from start (3h active) — expired
      vi.setSystemTime(new Date('2026-04-05T14:00:00Z'))
      expect(isExpired(resumed)).toBe(true)
    })
  })

  describe('auto-limit stop', () => {
    it('caps duration at AUTO_LIMIT_MS when expired', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T14:00:00Z'))
      const stopped = stopSession(session)

      expect(stopped.durationMs).toBe(AUTO_LIMIT_MS)
    })
  })

  describe('createManualSession', () => {
    it('creates a stopped session from date + duration', () => {
      const s = createManualSession({ userId: 'user-1', activityId: 'act-1', date: '2026-09-06', durationMs: 40 * 60000 })
      expect(s.date).toBe('2026-09-06')
      expect(s.startedAt).toEqual(new Date('2026-09-06T12:00:00.000Z'))
      expect(s.stoppedAt).toEqual(new Date('2026-09-06T12:40:00.000Z'))
      expect(s.durationMs).toBe(40 * 60000)
      expect(s.pausedAt).toBeNull()
      expect(s.totalPausedMs).toBe(0)
      expect(s.id).toBeDefined()
    })

    it('rejects non-positive duration', () => {
      expect(() => createManualSession({ userId: 'u', activityId: 'a', date: '2026-09-06', durationMs: 0 }))
        .toThrow('Длительность должна быть больше нуля')
    })

    it('rejects malformed date', () => {
      expect(() => createManualSession({ userId: 'u', activityId: 'a', date: 'не дата', durationMs: 1000 }))
        .toThrow('Некорректная дата')
    })
  })

  describe('updateSession', () => {
    it('changes only duration, keeps real startedAt', () => {
      const base = createSession({ userId: 'user-1', activityId: 'act-1' }) // startedAt 2026-04-05T10:00:00Z
      const stopped = stopSession(base)
      const updated = updateSession(stopped, { durationMs: 40 * 60000 })
      expect(updated.startedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
      expect(updated.durationMs).toBe(40 * 60000)
      expect(updated.stoppedAt).toEqual(new Date('2026-04-05T10:40:00.000Z'))
      expect(updated.date).toBe('2026-04-05')
    })

    it('rebuilds startedAt from noon when date changes', () => {
      const base = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(base)
      const updated = updateSession(stopped, { date: '2026-08-20', durationMs: 25 * 60000 })
      expect(updated.date).toBe('2026-08-20')
      expect(updated.startedAt).toEqual(new Date('2026-08-20T12:00:00.000Z'))
      expect(updated.stoppedAt).toEqual(new Date('2026-08-20T12:25:00.000Z'))
    })

    it('rejects non-positive duration', () => {
      const stopped = stopSession(createSession({ userId: 'u', activityId: 'a' }))
      expect(() => updateSession(stopped, { durationMs: -5 })).toThrow('Длительность должна быть больше нуля')
    })

    it('rejects a session that is still running', () => {
      const active = createSession({ userId: 'u', activityId: 'a' })
      expect(() => updateSession(active, { durationMs: 40 * 60000 })).toThrow('Сессия ещё идёт')
    })
  })
})
