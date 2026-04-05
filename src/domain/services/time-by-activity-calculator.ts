import { SessionData, ActivityData, ActivityTimeBreakdown } from '@/domain/types'

export function calculateTimeByActivity(
  sessions: SessionData[],
  activities: ActivityData[]
): ActivityTimeBreakdown[] {
  const byActivity = new Map<string, { totalMs: number; sessionCount: number }>()

  for (const session of sessions) {
    if (session.durationMs === null) continue
    const current = byActivity.get(session.activityId) ?? { totalMs: 0, sessionCount: 0 }
    byActivity.set(session.activityId, {
      totalMs: current.totalMs + session.durationMs,
      sessionCount: current.sessionCount + 1,
    })
  }

  const activityMap = new Map(activities.map((a) => [a.id, a]))

  return [...byActivity.entries()].map(([activityId, { totalMs, sessionCount }]) => {
    const activity = activityMap.get(activityId)
    return {
      activityId,
      activityName: activity?.name ?? 'Неизвестно',
      activityIcon: activity?.icon ?? '❓',
      totalMs,
      sessionCount,
    }
  })
}
