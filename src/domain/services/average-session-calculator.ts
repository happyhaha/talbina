import { SessionData } from '@/domain/types'

export function calculateAverageSession(sessions: SessionData[]): number {
  const completed = sessions.filter((s) => s.durationMs !== null)
  if (completed.length === 0) return 0
  const total = completed.reduce((sum, s) => sum + s.durationMs!, 0)
  return Math.round(total / completed.length)
}
