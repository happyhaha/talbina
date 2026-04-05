import { StreakResult } from '@/domain/types'

interface StreakBadgeProps { streak: StreakResult }

export function StreakBadge({ streak }: StreakBadgeProps) {
  if (streak.currentStreak === 0) return null
  return <div className="streak-badge">{streak.currentStreak} {streak.currentStreak === 1 ? 'день' : 'дней'} подряд</div>
}
