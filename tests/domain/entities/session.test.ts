import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createSession, stopSession, getElapsedMs, isExpired } from '@/domain/entities/session'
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
  })

  describe('auto-limit stop', () => {
    it('caps duration at AUTO_LIMIT_MS when expired', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T14:00:00Z'))
      const stopped = stopSession(session)

      expect(stopped.durationMs).toBe(AUTO_LIMIT_MS)
    })
  })
})
