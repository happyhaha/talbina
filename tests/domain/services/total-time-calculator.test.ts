import { describe, it, expect } from 'vitest'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { SessionData } from '@/domain/types'

function makeSession(durationMs: number): SessionData {
  return { id: crypto.randomUUID(), userId: 'user-1', activityId: 'act-1', startedAt: new Date(), stoppedAt: new Date(), durationMs, pausedAt: null, totalPausedMs: 0, date: '2026-04-05', updatedAt: new Date() }
}

describe('TotalTimeCalculator', () => {
  it('returns 0 for empty sessions', () => { expect(calculateTotalTime([])).toBe(0) })
  it('sums durations', () => { expect(calculateTotalTime([makeSession(3600000), makeSession(1800000)])).toBe(5400000) })
  it('ignores null durations', () => { expect(calculateTotalTime([makeSession(3600000), { ...makeSession(0), durationMs: null }])).toBe(3600000) })
})
