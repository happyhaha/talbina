import { describe, it, expect } from 'vitest'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { SessionData, ActivityData } from '@/domain/types'

function makeSession(activityId: string, durationMs: number): SessionData {
  return { id: crypto.randomUUID(), userId: 'user-1', activityId, startedAt: new Date(), stoppedAt: new Date(), durationMs, date: '2026-04-05' }
}
function makeActivity(id: string, name: string, icon: string): ActivityData {
  return { id, userId: 'user-1', name, icon, type: 'basic', isSystem: false, createdAt: new Date() }
}

describe('TimeByActivityCalculator', () => {
  it('groups time by activity', () => {
    const activities = [makeActivity('act-1', 'Уборка', '🧹'), makeActivity('act-2', 'Чтение', '📖')]
    const sessions = [makeSession('act-1', 3600000), makeSession('act-2', 1800000), makeSession('act-1', 1800000)]
    const result = calculateTimeByActivity(sessions, activities)
    expect(result).toHaveLength(2)
    expect(result.find((r) => r.activityId === 'act-1')?.totalMs).toBe(5400000)
    expect(result.find((r) => r.activityId === 'act-2')?.totalMs).toBe(1800000)
  })
  it('returns empty for no sessions', () => { expect(calculateTimeByActivity([], [])).toEqual([]) })
})
