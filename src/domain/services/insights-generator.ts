import { ActivityTimeBreakdown } from '@/domain/types'
import { DailyActivityBreakdown } from '@/presentation/hooks/use-stats'

interface InsightsInput {
  totalMs: number
  prevWeekMs: number
  breakdown: ActivityTimeBreakdown[]
  dailyBreakdown: DailyActivityBreakdown[]
  streakDays: number
}

interface Insight {
  text: string
  priority: number
}

const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

function formatH(ms: number): string {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.round((ms % 3600000) / 60000)
  return hours > 0 ? `${hours}ч ${minutes}м` : `${minutes}м`
}

export function generateInsights(input: InsightsInput): string[] {
  const { totalMs, prevWeekMs, breakdown, dailyBreakdown, streakDays } = input
  const insights: Insight[] = []

  // Week comparison
  if (prevWeekMs > 0 && totalMs > 0) {
    const change = ((totalMs - prevWeekMs) / prevWeekMs) * 100
    if (change > 10) {
      insights.push({ text: `Общее время выросло на ${Math.round(change)}% по сравнению с прошлой неделей`, priority: 10 })
    } else if (change < -10) {
      insights.push({ text: `Общее время снизилось на ${Math.round(Math.abs(change))}% по сравнению с прошлой неделей`, priority: 10 })
    }
  }

  // First week
  if (prevWeekMs === 0 && totalMs > 0) {
    insights.push({ text: `Первая неделя: ${formatH(totalMs)} уже в копилке`, priority: 8 })
  }

  // Dominant activity
  if (breakdown.length >= 2 && totalMs > 0) {
    const sorted = [...breakdown].sort((a, b) => b.totalMs - a.totalMs)
    const topPct = Math.round((sorted[0].totalMs / totalMs) * 100)
    if (topPct >= 60) {
      insights.push({ text: `${sorted[0].activityName} занимает ${topPct}% всего времени`, priority: 7 })
    }
  }

  // Activity growth (compare proportions if we have prev week data)
  if (breakdown.length >= 2 && totalMs > 0) {
    const sorted = [...breakdown].sort((a, b) => b.totalMs - a.totalMs)
    const top = sorted[0]
    const second = sorted[1]
    if (second.totalMs > 0) {
      const ratio = Math.round(top.totalMs / second.totalMs * 10) / 10
      if (ratio >= 2) {
        insights.push({ text: `На ${top.activityName.toLowerCase()} уходит в ${ratio}x больше времени чем на ${second.activityName.toLowerCase()}`, priority: 6 })
      }
    }
  }

  // Best day
  const daysWithData = dailyBreakdown.filter((d) => d.totalMs > 0)
  if (daysWithData.length >= 3) {
    const best = daysWithData.reduce((a, b) => a.totalMs > b.totalMs ? a : b)
    const dayName = DAYS[new Date(best.date).getDay()]
    insights.push({ text: `Самый активный день — ${dayName}: ${formatH(best.totalMs)}`, priority: 5 })
  }

  // Average session length
  if (totalMs > 0) {
    const totalSessions = dailyBreakdown.reduce((sum, d) => sum + d.segments.length, 0)
    if (totalSessions >= 3) {
      const avg = Math.round(totalMs / totalSessions / 60000)
      insights.push({ text: `Средняя сессия длится ${avg} минут`, priority: 4 })
    }
  }

  // Active days count
  if (daysWithData.length > 0) {
    insights.push({ text: `Активных дней на этой неделе: ${daysWithData.length} из 7`, priority: 3 })
  }

  // Streak
  if (streakDays >= 7) {
    insights.push({ text: `${streakDays} дней без пропусков. Стабильный ритм.`, priority: 9 })
  }

  // No data
  if (totalMs === 0) {
    return ['На этой неделе пока нет данных']
  }

  return insights
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3)
    .map((i) => i.text)
}
