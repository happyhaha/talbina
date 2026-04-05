import { SessionData, ActivityData, ActivityTimeBreakdown } from '@/domain/types'

export function calculateTimeByActivity(
  sessions: SessionData[],
  activities: ActivityData[]
): ActivityTimeBreakdown[] {
  const byActivity = new Map<string, number>()

  for (const session of sessions) {
    if (session.durationMs === null) continue
    const current = byActivity.get(session.activityId) ?? 0
    byActivity.set(session.activityId, current + session.durationMs)
  }

  const activityMap = new Map(activities.map((a) => [a.id, a]))

  return [...byActivity.entries()].map(([activityId, totalMs]) => {
    const activity = activityMap.get(activityId)
    return {
      activityId,
      activityName: activity?.name ?? 'Неизвестно',
      activityIcon: activity?.icon ?? '❓',
      totalMs,
    }
  })
}
