import { useState, useEffect } from 'react'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useBooks } from '@/presentation/hooks/use-books'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData, ReadingDetailsData } from '@/domain/types'

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

function getWeekRange(): [string, string] {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)]
}

function getMonthRange(): [string, string] {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)
  return [from, to]
}

function getLast30DaysRange(): [string, string] {
  const now = new Date()
  const from = new Date(now)
  from.setDate(now.getDate() - 29)
  return [from.toISOString().slice(0, 10), now.toISOString().slice(0, 10)]
}

function getLast30Days(): string[] {
  const days: string[] = []
  const now = new Date()
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

function totalPagesFromDetails(details: ReadingDetailsData[]): number {
  return details.reduce((sum, d) => sum + ((d.endPage ?? d.startPage) - d.startPage), 0)
}

function pluralizeDays(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 19) return 'дней'
  if (mod10 === 1) return 'день'
  if (mod10 >= 2 && mod10 <= 4) return 'дня'
  return 'дней'
}

export function ProgressPage() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const { finishedBooks } = useBooks()

  const [weekSessions, setWeekSessions] = useState<SessionData[]>([])
  const [monthSessions, setMonthSessions] = useState<SessionData[]>([])
  const [allSessions, setAllSessions] = useState<SessionData[]>([])
  const [weekDetails, setWeekDetails] = useState<ReadingDetailsData[]>([])
  const [monthDetails, setMonthDetails] = useState<ReadingDetailsData[]>([])
  const [calendarSessions, setCalendarSessions] = useState<SessionData[]>([])

  useEffect(() => {
    if (!user) return
    const [weekFrom, weekTo] = getWeekRange()
    const [monthFrom, monthTo] = getMonthRange()
    const [calFrom, calTo] = getLast30DaysRange()

    sessionRepo.getByDateRange(user.id, weekFrom, weekTo).then(setWeekSessions)
    sessionRepo.getByDateRange(user.id, monthFrom, monthTo).then(setMonthSessions)
    sessionRepo.getByDateRange(user.id, '2000-01-01', '2099-12-31').then(setAllSessions)
    sessionRepo.getByDateRange(user.id, calFrom, calTo).then(setCalendarSessions)
    sessionRepo.getReadingDetailsByDateRange(user.id, weekFrom, weekTo).then(setWeekDetails)
    sessionRepo.getReadingDetailsByDateRange(user.id, monthFrom, monthTo).then(setMonthDetails)
  }, [user, sessionRepo])

  const today = new Date().toISOString().slice(0, 10)

  const weekMs = calculateTotalTime(weekSessions)
  const monthMs = calculateTotalTime(monthSessions)
  const weekPages = totalPagesFromDetails(weekDetails)
  const monthPages = totalPagesFromDetails(monthDetails)

  const streak = calculateStreak(allSessions, today)

  // finished books this month
  const [monthFrom, monthTo] = getMonthRange()
  const finishedThisMonth = finishedBooks.filter((b) => {
    if (!b.finishedAt) return false
    const d = b.finishedAt.toISOString().slice(0, 10)
    return d >= monthFrom && d <= monthTo
  }).length

  // calendar heatmap
  const last30Days = getLast30Days()
  const activeDates = new Set(calendarSessions.map((s) => s.date))

  // pad to start on Monday
  const firstDayOfWeek = (new Date(last30Days[0]).getDay() + 6) % 7 // 0=Mon
  const paddedDays: (string | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...last30Days,
  ]

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24 space-y-6">
      <h2 className="text-2xl font-bold font-headline text-on-surface">Прогресс</h2>

      {/* Summary cards */}
      <section className="grid grid-cols-2 gap-3">
        {/* За неделю */}
        <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">За неделю</p>
          <p className="text-xl font-bold text-primary font-headline">{formatDuration(weekMs)}</p>
          {weekPages > 0 && (
            <p className="text-xs text-on-surface-variant mt-0.5">{weekPages} стр</p>
          )}
        </div>

        {/* За месяц */}
        <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">За месяц</p>
          <p className="text-xl font-bold text-primary font-headline">{formatDuration(monthMs)}</p>
          {monthPages > 0 && (
            <p className="text-xs text-on-surface-variant mt-0.5">{monthPages} стр</p>
          )}
        </div>

        {/* Дочитано за месяц — only if > 0 */}
        {finishedThisMonth > 0 && (
          <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">Дочитано</p>
            <p className="text-xl font-bold text-on-surface font-headline">{finishedThisMonth}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">за месяц</p>
          </div>
        )}

        {/* Streak — only if > 0 */}
        {streak.currentStreak > 0 && (
          <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">Подряд</p>
            <p className="text-xl font-bold text-on-surface font-headline">🔥 {streak.currentStreak}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">{pluralizeDays(streak.currentStreak)}</p>
          </div>
        )}
      </section>

      {/* Calendar heatmap */}
      <section>
        <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-3">Последние 30 дней</p>

        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
            <div key={d} className="text-center text-[9px] font-bold text-on-surface-variant uppercase tracking-wider">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {paddedDays.map((day, i) => {
            if (day === null) {
              return <div key={`pad-${i}`} />
            }
            const isToday = day === today
            const hasActivity = activeDates.has(day)
            const dayNum = parseInt(day.slice(8), 10)

            return (
              <div
                key={day}
                className={[
                  'aspect-square rounded-lg flex items-center justify-center text-[11px] font-medium',
                  hasActivity
                    ? 'bg-primary/20 text-primary'
                    : 'bg-surface-container-low text-on-surface-variant/50',
                  isToday
                    ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface'
                    : '',
                ].join(' ')}
              >
                {dayNum}
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
