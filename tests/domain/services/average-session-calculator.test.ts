import { describe, it, expect } from 'vitest'
import { calculateAverageSession } from '@/domain/services/average-session-calculator'
import { SessionData } from '@/domain/types'

function makeSession(durationMs: number): SessionData {
  return { id: crypto.randomUUID(), userId: 'user-1', activityId: 'act-1', startedAt: new Date(), stoppedAt: new Date(), durationMs, date: '2026-04-05' }
}

describe('AverageSessionCalculator', () => {
  it('returns 0 for empty', () => { expect(calculateAverageSession([])).toBe(0) })
  it('calculates average', () => { expect(calculateAverageSession([makeSession(3600000), makeSession(1800000)])).toBe(2700000) })
  it('ignores null durations', () => { expect(calculateAverageSession([makeSession(3600000), { ...makeSession(0), durationMs: null }])).toBe(3600000) })
})
