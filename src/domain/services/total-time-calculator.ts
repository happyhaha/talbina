import { SessionData } from '@/domain/types'

export function calculateTotalTime(sessions: SessionData[]): number {
  return sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
}
