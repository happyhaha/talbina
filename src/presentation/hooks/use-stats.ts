import { useState, useEffect } from 'react'
import { useAuth } from './use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useActivities } from './use-activities'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { calculateDailyTrend } from '@/domain/services/daily-trend-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { DailyTrend, ActivityTimeBreakdown, StreakResult, SessionData } from '@/domain/types'

function getWeekRange(): [string, string] {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)]
}

function getPrevWeekRange(): [string, string] {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7) - 7)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)]
}

export interface DailyActivityBreakdown {
  date: string
  segments: { activityId: string; ms: number }[]
  totalMs: number
}

function buildDailyBreakdown(sessions: SessionData[], from: string, to: string): DailyActivityBreakdown[] {
  const days: DailyActivityBreakdown[] = []
  const d = new Date(from)
  const end = new Date(to)
  while (d <= end) {
    const date = d.toISOString().slice(0, 10)
    const daySessions = sessions.filter((s) => s.date === date)
    const byActivity = new Map<string, number>()
    for (const s of daySessions) {
      byActivity.set(s.activityId, (byActivity.get(s.activityId) ?? 0) + (s.durationMs ?? 0))
    }
    const segments = [...byActivity.entries()].map(([activityId, ms]) => ({ activityId, ms }))
    days.push({ date, segments, totalMs: segments.reduce((sum, s) => sum + s.ms, 0) })
    d.setDate(d.getDate() + 1)
  }
  return days
}

export function useWeeklyStats() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const { activities } = useActivities()
  const [totalMs, setTotalMs] = useState(0)
  const [prevWeekMs, setPrevWeekMs] = useState(0)
  const [breakdown, setBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [dailyTrend, setDailyTrend] = useState<DailyTrend[]>([])
  const [dailyBreakdown, setDailyBreakdown] = useState<DailyActivityBreakdown[]>([])
  const [streak, setStreak] = useState<StreakResult>({ activityId: null, currentStreak: 0, longestStreak: 0 })

  useEffect(() => {
    if (!user || activities.length === 0) return
    const [from, to] = getWeekRange()
    const [prevFrom, prevTo] = getPrevWeekRange()
    const today = new Date().toISOString().slice(0, 10)

    sessionRepo.getByDateRange(user.id, from, to).then((sessions) => {
      setTotalMs(calculateTotalTime(sessions))
      setBreakdown(calculateTimeByActivity(sessions, activities))
      setDailyTrend(calculateDailyTrend(sessions))
      setDailyBreakdown(buildDailyBreakdown(sessions, from, to))
    })

    sessionRepo.getByDateRange(user.id, prevFrom, prevTo).then((sessions) => {
      setPrevWeekMs(calculateTotalTime(sessions))
    })

    sessionRepo.getByDateRange(user.id, '2000-01-01', today).then((allSessions) => {
      setStreak(calculateStreak(allSessions, today))
    })
  }, [user, sessionRepo, activities])

  return { totalMs, prevWeekMs, breakdown, dailyTrend, dailyBreakdown, streak }
}
