import { describe, it, expect } from 'vitest'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, activityId: string = 'act-1'): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId,
    startedAt: new Date(`${date}T10:00:00Z`),
    stoppedAt: new Date(`${date}T11:00:00Z`),
    durationMs: 3600000,
    pausedAt: null,
    totalPausedMs: 0,
    date,
    updatedAt: new Date(`${date}T11:00:00Z`),
  }
}

describe('StreakCalculator', () => {
  it('returns 0 for no sessions', () => {
    const result = calculateStreak([], '2026-04-05')
    expect(result.currentStreak).toBe(0)
    expect(result.longestStreak).toBe(0)
  })

  it('returns 1 for a single session today', () => {
    const sessions = [makeSession('2026-04-05')]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(1)
  })

  it('counts consecutive days', () => {
    const sessions = [
      makeSession('2026-04-03'),
      makeSession('2026-04-04'),
      makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(3)
  })

  it('breaks streak on missing day', () => {
    const sessions = [
      makeSession('2026-04-02'),
      makeSession('2026-04-04'),
      makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(2)
  })

  it('streak is 0 if no session today', () => {
    const sessions = [makeSession('2026-04-03'), makeSession('2026-04-04')]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(0)
  })

  it('tracks longest streak separately', () => {
    const sessions = [
      makeSession('2026-03-01'), makeSession('2026-03-02'),
      makeSession('2026-03-03'), makeSession('2026-03-04'),
      makeSession('2026-03-05'),
      makeSession('2026-04-04'), makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(2)
    expect(result.longestStreak).toBe(5)
  })

  it('filters by activityId when provided', () => {
    const sessions = [
      makeSession('2026-04-03', 'reading'),
      makeSession('2026-04-04', 'cleaning'),
      makeSession('2026-04-05', 'reading'),
    ]
    const result = calculateStreak(sessions, '2026-04-05', 'reading')
    expect(result.currentStreak).toBe(1)
  })
})
