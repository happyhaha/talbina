import { describe, it, expect } from 'vitest'
import { comparePeriods } from '@/domain/services/period-comparison-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, durationMs: number): SessionData {
  return { id: crypto.randomUUID(), userId: 'user-1', activityId: 'act-1', startedAt: new Date(`${date}T10:00:00Z`), stoppedAt: new Date(`${date}T11:00:00Z`), durationMs, date }
}

describe('PeriodComparisonCalculator', () => {
  it('compares two sets of sessions', () => {
    const current = [makeSession('2026-04-01', 3600000), makeSession('2026-04-02', 3600000)]
    const previous = [makeSession('2026-03-01', 1800000)]
    const result = comparePeriods(current, previous)
    expect(result.currentPeriodMs).toBe(7200000)
    expect(result.previousPeriodMs).toBe(1800000)
    expect(result.differenceMs).toBe(5400000)
    expect(result.percentChange).toBe(300)
  })

  it('handles zero previous period', () => {
    const result = comparePeriods([makeSession('2026-04-01', 3600000)], [])
    expect(result.percentChange).toBe(100)
  })

  it('handles zero current period', () => {
    const result = comparePeriods([], [makeSession('2026-03-01', 3600000)])
    expect(result.percentChange).toBe(-100)
  })
})
