import { useWeeklyStats } from '@/presentation/hooks/use-stats'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useNavigate } from 'react-router-dom'
import { ACTIVITY_COLORS } from '@/domain/constants'
import { generateInsights } from '@/domain/services/insights-generator'

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function formatHours(ms: number): string {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.round((ms % 3600000) / 60000)
  return hours > 0 ? `${hours}ч ${minutes}м` : `${minutes}м`
}

function getDayLabel(date: string): string {
  const d = new Date(date)
  return DAYS[(d.getDay() + 6) % 7]
}

function pluralizeDays(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 19) return 'дней'
  if (mod10 === 1) return 'день'
  if (mod10 >= 2 && mod10 <= 4) return 'дня'
  return 'дней'
}

export function StatsPage() {
  const navigate = useNavigate()
  const { activities } = useActivities()
  const { totalMs, prevWeekMs, breakdown, dailyBreakdown, streak } = useWeeklyStats()

  const maxDayMs = Math.max(...dailyBreakdown.map((d) => d.totalMs), 1)

  const insights = generateInsights({
    totalMs, prevWeekMs, breakdown, dailyBreakdown, streakDays: streak.currentStreak,
  })

  function getColor(activityId: string): string {
    const activity = activities.find((a) => a.id === activityId)
    return activity?.color ?? ACTIVITY_COLORS[0]
  }

  function getName(activityId: string): string {
    return activities.find((a) => a.id === activityId)?.name ?? ''
  }

  const daysReversed = [...dailyBreakdown].reverse()

  return (
    <main className="pt-20 px-4 max-w-md mx-auto space-y-6 pb-24">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold font-headline text-on-surface mb-3">Статистика</h2>
        <div className="flex gap-3">
          <div className="flex-1 bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/15">
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">За неделю</p>
            <p className="text-2xl font-bold text-primary font-headline">{formatHours(totalMs)}</p>
          </div>
          {streak.currentStreak > 0 && (
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/15">
              <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">Подряд</p>
              <p className="text-2xl font-bold text-on-surface font-headline">🔥 {streak.currentStreak} {pluralizeDays(streak.currentStreak)}</p>
            </div>
          )}
        </div>
      </div>

      {/* Timeline */}
      <section className="bg-surface-container-lowest rounded-xl p-4 shadow-[0_8px_24px_rgba(50,51,49,0.04)] space-y-1.5">
        {daysReversed.map((day) => {
          const isToday = day.date === new Date().toISOString().slice(0, 10)
          return (
            <div key={day.date} className="flex items-center gap-3">
              <span className={`text-[10px] font-bold uppercase tracking-wider w-6 shrink-0 ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                {getDayLabel(day.date)}
              </span>
              {day.totalMs > 0 ? (
                <div className="flex-1 flex gap-0.5 h-7 items-center">
                  {day.segments.map((seg) => {
                    const widthPct = (seg.ms / maxDayMs) * 100
                    return (
                      <div
                        key={seg.activityId}
                        className="h-full rounded flex items-center justify-center overflow-hidden"
                        style={{
                          backgroundColor: getColor(seg.activityId),
                          width: `${Math.max(widthPct, 3)}%`,
                          minWidth: '16px',
                        }}
                      >
                        {widthPct > 15 && (
                          <span className="text-[9px] font-medium text-white truncate px-1">{getName(seg.activityId)}</span>
                        )}
                      </div>
                    )
                  })}
                  <span className="text-[10px] text-on-surface-variant ml-1.5 shrink-0">{formatHours(day.totalMs)}</span>
                </div>
              ) : (
                <div className="flex-1 h-7 flex items-center">
                  <div className="w-full h-1 bg-surface-container-high rounded-full" />
                </div>
              )}
            </div>
          )
        })}
      </section>

      {/* Insights */}
      {insights.length > 0 && (
        <section className="bg-gradient-to-br from-tertiary-fixed to-surface-container-low rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-primary-dim text-lg">auto_awesome</span>
            <span className="text-[10px] font-bold text-primary-dim uppercase tracking-widest">Наблюдения</span>
          </div>
          {insights.map((text, i) => (
            <p key={i} className="text-xs text-on-surface leading-relaxed">· {text}</p>
          ))}
        </section>
      )}

      {/* Activities — detail links */}
      <section>
        <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest px-1 mb-3">Подробнее по занятиям</p>
        <div className="space-y-2">
          {breakdown.filter((item) => {
            const activity = activities.find((a) => a.id === item.activityId)
            return !activity?.archivedAt
          }).map((item) => (
            <button
              key={item.activityId}
              onClick={() => navigate(`/stats/${item.activityId}`)}
              className="w-full flex items-center gap-3 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
            >
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: getColor(item.activityId) }} />
              <span className="flex-1 font-medium text-on-surface text-sm">{item.activityName}</span>
              <span className="material-symbols-outlined text-on-surface-variant/30 text-lg">chevron_right</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
