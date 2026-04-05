import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useSessions } from '@/presentation/hooks/use-sessions'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useSync } from '@/presentation/hooks/use-sync'
import { ActivityCard } from '@/presentation/components/activity-card'
import { TimerDisplay } from '@/presentation/components/timer-display'
import { TodaySummary } from '@/presentation/components/today-summary'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { ActivityTimeBreakdown } from '@/domain/types'

export function HomePage() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { activities, loading: activitiesLoading } = useActivities()
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()
  const { getByDateRange } = useSessions()
  const [todayBreakdown, setTodayBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [todayTotal, setTodayTotal] = useState(0)
  const [showReadingStart, setShowReadingStart] = useState(false)
  const [showReadingStop, setShowReadingStop] = useState(false)

  useSync()

  useEffect(() => {
    if (!activitiesLoading && activities.length === 0) {
      navigate('/onboarding')
    }
  }, [activitiesLoading, activities, navigate])

  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    getByDateRange(today, today).then((sessions) => {
      setTodayBreakdown(calculateTimeByActivity(sessions, activities))
      setTodayTotal(calculateTotalTime(sessions))
    })
  }, [today, activities, isRunning])

  const activeActivity = activeSession
    ? activities.find((a) => a.id === activeSession.activityId)
    : null

  function handleActivityTap(activityId: string) {
    const activity = activities.find((a) => a.id === activityId)
    if (activity?.type === 'reading') {
      setShowReadingStart(true)
      return
    }
    start(activityId)
  }

  function handleStop() {
    if (activeActivity?.type === 'reading') {
      setShowReadingStop(true)
      return
    }
    stop()
  }

  return (
    <div className="home-page">
      <header className="home-page__header">
        <h1>Тальбина</h1>
        <button onClick={signOut} className="home-page__logout">Выйти</button>
      </header>

      {isRunning && activeActivity ? (
        <TimerDisplay
          elapsedMs={elapsedMs}
          activityName={activeActivity.name}
          activityIcon={activeActivity.icon}
          onStop={handleStop}
        />
      ) : (
        <div className="activity-grid">
          {activities.map((activity) => (
            <ActivityCard
              key={activity.id}
              name={activity.name}
              icon={activity.icon}
              onClick={() => handleActivityTap(activity.id)}
            />
          ))}
        </div>
      )}

      <TodaySummary breakdown={todayBreakdown} totalMs={todayTotal} />
    </div>
  )
}
