import { ActivityTimeBreakdown } from '@/domain/types'

interface TodaySummaryProps {
  breakdown: ActivityTimeBreakdown[]
  totalMs: number
}

function formatMinutes(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours} ч ${remaining} мин` : `${hours} ч`
}

export function TodaySummary({ breakdown, totalMs }: TodaySummaryProps) {
  if (breakdown.length === 0) {
    return <div className="today-summary"><p>Сегодня пока ничего</p></div>
  }
  return (
    <div className="today-summary">
      <h3>Сегодня — {formatMinutes(totalMs)}</h3>
      <ul>
        {breakdown.map((item) => (
          <li key={item.activityId}>{item.activityIcon} {item.activityName} — {formatMinutes(item.totalMs)}</li>
        ))}
      </ul>
    </div>
  )
}
