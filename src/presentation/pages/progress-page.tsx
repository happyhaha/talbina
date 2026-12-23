import { useState, useEffect } from 'react'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useBooks } from '@/presentation/hooks/use-books'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData, ReadingDetailsData } from '@/domain/types'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'
import { formatLocalDate, getTodayLocalDate, parseLocalDate } from '@/domain/utils/local-date'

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
  return [formatLocalDate(monday), formatLocalDate(sunday)]
}

function getMonthRange(): [string, string] {
  const now = new Date()
  const from = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1))
  const to = formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
  return [from, to]
}

function getLast30DaysRange(): [string, string] {
  const now = new Date()
  const from = new Date(now)
  from.setDate(now.getDate() - 29)
  return [formatLocalDate(from), formatLocalDate(now)]
}

function getLast30Days(): string[] {
  const days: string[] = []
  const now = new Date()
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    days.push(formatLocalDate(d))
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
  const { sessionRepo, localStore } = useRepositories()
  const { finishedBooks } = useBooks()

  const [weekSessions, setWeekSessions] = useState<SessionData[]>([])
  const [monthSessions, setMonthSessions] = useState<SessionData[]>([])
  const [allSessions, setAllSessions] = useState<SessionData[]>([])
  const [weekDetails, setWeekDetails] = useState<ReadingDetailsData[]>([])
  const [monthDetails, setMonthDetails] = useState<ReadingDetailsData[]>([])
  const [calendarSessions, setCalendarSessions] = useState<SessionData[]>([])

  useEffect(() => {
    if (!user) return
    let active = true
    const load = () => {
      const [weekFrom, weekTo] = getWeekRange()
      const [monthFrom, monthTo] = getMonthRange()
      const [calFrom, calTo] = getLast30DaysRange()

      sessionRepo.getByDateRange(user.id, weekFrom, weekTo).then((d) => { if (active) setWeekSessions(d) }).catch(() => {})
      sessionRepo.getByDateRange(user.id, monthFrom, monthTo).then((d) => { if (active) setMonthSessions(d) }).catch(() => {})
      sessionRepo.getByDateRange(user.id, '2000-01-01', '2099-12-31').then((d) => { if (active) setAllSessions(d) }).catch(() => {})
      sessionRepo.getByDateRange(user.id, calFrom, calTo).then((d) => { if (active) setCalendarSessions(d) }).catch(() => {})
      sessionRepo.getReadingDetailsByDateRange(user.id, weekFrom, weekTo).then((d) => { if (active) setWeekDetails(d) }).catch(() => {})
      sessionRepo.getReadingDetailsByDateRange(user.id, monthFrom, monthTo).then((d) => { if (active) setMonthDetails(d) }).catch(() => {})
    }
    load()
    const unsubscribe = localStore.subscribe((store) => {
      if (store === 'sessions' || store === 'reading_details' || store === '*') {
        load()
      }
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [user, sessionRepo, localStore])

  const now = new Date()
  const today = getTodayLocalDate()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  const weekMs = calculateTotalTime(weekSessions)
  const monthMs = calculateTotalTime(monthSessions)
  const weekPages = totalPagesFromDetails(weekDetails)
  const monthPages = totalPagesFromDetails(monthDetails)

  const streak = calculateStreak(allSessions, today)

  // finished books this month (prefer explicit readMonth/readYear)
  const finishedThisMonth = finishedBooks.filter((b) => {
    if (b.readMonth != null && b.readYear != null) {
      return b.readMonth === currentMonth && b.readYear === currentYear
    }
    if (!b.finishedAt) return false
    return b.finishedAt.getMonth() + 1 === currentMonth && b.finishedAt.getFullYear() === currentYear
  }).length

  // calendar heatmap with intensity
  const last30Days = getLast30Days()
  const msPerDay = new Map<string, number>()
  for (const s of calendarSessions) {
    msPerDay.set(s.date, (msPerDay.get(s.date) ?? 0) + (s.durationMs ?? 0))
  }

  // intensity levels: 0 = none, 1 = <15min, 2 = <45min, 3 = <90min, 4 = 90min+
  function getIntensity(ms: number): number {
    if (ms === 0) return 0
    if (ms < 15 * 60000) return 1
    if (ms < 45 * 60000) return 2
    if (ms < 90 * 60000) return 3
    return 4
  }

  const intensityStyles: { bg: string; text: string }[] = [
    { bg: 'var(--color-surface-container-low)', text: 'var(--color-on-surface-variant)' },
    { bg: 'color-mix(in srgb, var(--color-primary) 15%, transparent)', text: 'var(--color-primary)' },
    { bg: 'color-mix(in srgb, var(--color-primary) 30%, transparent)', text: 'var(--color-primary)' },
    { bg: 'color-mix(in srgb, var(--color-primary) 55%, transparent)', text: 'var(--color-primary)' },
    { bg: 'color-mix(in srgb, var(--color-primary) 80%, transparent)', text: '#fff' },
  ]

  // pad to start on Monday
  const firstDayOfWeek = (parseLocalDate(last30Days[0]).getDay() + 6) % 7 // 0=Mon
  const paddedDays: (string | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...last30Days,
  ]

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24 space-y-6">
      <h2 className="text-2xl font-bold font-headline text-on-surface">Прогресс</h2>

      <PageHintBanner
        hintId="progress"
        icon="📈"
        title="Ваш прогресс"
        text="Сколько читаете за неделю и месяц, количество дней подряд. Календарь показывает в какие дни вы читали."
      />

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
            const ms = msPerDay.get(day) ?? 0
            const level = getIntensity(ms)
            const dayNum = parseInt(day.slice(8), 10)
            const s = intensityStyles[level]

            return (
              <div
                key={day}
                className={`aspect-square rounded-lg flex items-center justify-center text-[11px] font-medium ${isToday ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface' : ''}`}
                style={{ backgroundColor: s.bg, color: s.text, opacity: level === 0 ? 0.5 : 1 }}
              >
                {dayNum}
              </div>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-end gap-1.5 mt-2">
          <span className="text-[9px] text-on-surface-variant">Меньше</span>
          {intensityStyles.map((s, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded"
              style={{ backgroundColor: s.bg, opacity: i === 0 ? 0.5 : 1 }}
            />
          ))}
          <span className="text-[9px] text-on-surface-variant">Больше</span>
        </div>
      </section>
    </main>
  )
}
