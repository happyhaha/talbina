import { SessionData, ActivityId, StreakResult } from '@/domain/types'

export function calculateStreak(
  sessions: SessionData[],
  today: string,
  activityId?: ActivityId
): StreakResult {
  const filtered = activityId
    ? sessions.filter((s) => s.activityId === activityId)
    : sessions

  const uniqueDates = [...new Set(filtered.map((s) => s.date))].sort()

  if (uniqueDates.length === 0) {
    return { activityId: activityId ?? null, currentStreak: 0, longestStreak: 0 }
  }

  let longestStreak = 1
  let currentRun = 1

  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(uniqueDates[i - 1])
    const curr = new Date(uniqueDates[i])
    const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)

    if (diffDays === 1) {
      currentRun++
    } else {
      currentRun = 1
    }

    if (currentRun > longestStreak) {
      longestStreak = currentRun
    }
  }

  let currentStreak = 0
  if (uniqueDates[uniqueDates.length - 1] === today) {
    currentStreak = 1
    for (let i = uniqueDates.length - 2; i >= 0; i--) {
      const curr = new Date(uniqueDates[i + 1])
      const prev = new Date(uniqueDates[i])
      const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)

      if (diffDays === 1) {
        currentStreak++
      } else {
        break
      }
    }
  }

  return { activityId: activityId ?? null, currentStreak, longestStreak }
}
