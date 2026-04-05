import { useState, useEffect } from 'react'
import { useAuth } from './use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useActivities } from './use-activities'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { calculateDailyTrend } from '@/domain/services/daily-trend-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { DailyTrend, ActivityTimeBreakdown, StreakResult } from '@/domain/types'

function getWeekRange(): [string, string] {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)]
}

export function useWeeklyStats() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const { activities } = useActivities()
  const [totalMs, setTotalMs] = useState(0)
  const [breakdown, setBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [dailyTrend, setDailyTrend] = useState<DailyTrend[]>([])
  const [streak, setStreak] = useState<StreakResult>({ activityId: null, currentStreak: 0, longestStreak: 0 })

  useEffect(() => {
    if (!user || activities.length === 0) return
    const [from, to] = getWeekRange()
    const today = new Date().toISOString().slice(0, 10)

    sessionRepo.getByDateRange(user.id, from, to).then((sessions) => {
      setTotalMs(calculateTotalTime(sessions))
      setBreakdown(calculateTimeByActivity(sessions, activities))
      setDailyTrend(calculateDailyTrend(sessions))
    })

    sessionRepo.getByDateRange(user.id, '2000-01-01', today).then((allSessions) => {
      setStreak(calculateStreak(allSessions, today))
    })
  }, [user, sessionRepo, activities])

  return { totalMs, breakdown, dailyTrend, streak }
}
