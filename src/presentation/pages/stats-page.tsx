import { useWeeklyStats } from '@/presentation/hooks/use-stats'
import { DailyChart } from '@/presentation/components/daily-chart'
import { StreakBadge } from '@/presentation/components/streak-badge'
import { StatCard } from '@/presentation/components/stat-card'
import { Link } from 'react-router-dom'

function formatHours(ms: number): string {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.round((ms % 3600000) / 60000)
  return hours > 0 ? `${hours} ч ${minutes} мин` : `${minutes} мин`
}

export function StatsPage() {
  const { totalMs, breakdown, dailyTrend, streak } = useWeeklyStats()

  return (
    <div className="stats-page">
      <h2>Статистика</h2>
      <Link to="/">Назад</Link>
      <StreakBadge streak={streak} />
      <StatCard label="Всего за неделю" value={formatHours(totalMs)} />
      <h3>По дням</h3>
      <DailyChart data={dailyTrend} />
      <h3>По занятиям</h3>
      <ul>
        {breakdown.map((item) => (
          <li key={item.activityId}>{item.activityIcon} {item.activityName} — {formatHours(item.totalMs)}</li>
        ))}
      </ul>
    </div>
  )
}
