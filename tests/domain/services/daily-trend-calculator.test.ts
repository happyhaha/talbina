import { describe, it, expect } from 'vitest'
import { calculateDailyTrend } from '@/domain/services/daily-trend-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, durationMs: number): SessionData {
  return { id: crypto.randomUUID(), userId: 'user-1', activityId: 'act-1', startedAt: new Date(`${date}T10:00:00Z`), stoppedAt: new Date(`${date}T11:00:00Z`), durationMs, date }
}

describe('DailyTrendCalculator', () => {
  it('aggregates time per day', () => {
    const result = calculateDailyTrend([makeSession('2026-04-04', 3600000), makeSession('2026-04-04', 1800000), makeSession('2026-04-05', 7200000)])
    expect(result).toEqual([{ date: '2026-04-04', totalMs: 5400000 }, { date: '2026-04-05', totalMs: 7200000 }])
  })
  it('returns sorted by date', () => {
    const result = calculateDailyTrend([makeSession('2026-04-05', 1000), makeSession('2026-04-03', 2000)])
    expect(result[0].date).toBe('2026-04-03')
  })
})
