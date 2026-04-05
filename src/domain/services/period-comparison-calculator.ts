import { SessionData, PeriodComparison } from '@/domain/types'

export function comparePeriods(
  currentSessions: SessionData[],
  previousSessions: SessionData[]
): PeriodComparison {
  const currentPeriodMs = currentSessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const previousPeriodMs = previousSessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const differenceMs = currentPeriodMs - previousPeriodMs

  let percentChange: number
  if (previousPeriodMs === 0 && currentPeriodMs === 0) {
    percentChange = 0
  } else if (previousPeriodMs === 0) {
    percentChange = 100
  } else if (currentPeriodMs === 0) {
    percentChange = -100
  } else {
    percentChange = Math.round((differenceMs / previousPeriodMs) * 100)
  }

  return { currentPeriodMs, previousPeriodMs, differenceMs, percentChange }
}
