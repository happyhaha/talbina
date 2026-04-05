import { SessionData, DailyTrend } from '@/domain/types'

export function calculateDailyTrend(sessions: SessionData[]): DailyTrend[] {
  const byDate = new Map<string, number>()

  for (const session of sessions) {
    if (session.durationMs === null) continue
    const current = byDate.get(session.date) ?? 0
    byDate.set(session.date, current + session.durationMs)
  }

  return [...byDate.entries()]
    .map(([date, totalMs]) => ({ date, totalMs }))
    .sort((a, b) => a.date.localeCompare(b.date))
}
