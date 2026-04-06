import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useBooks } from '@/presentation/hooks/use-books'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { SessionData, ReadingDetailsData, BookData } from '@/domain/types'
import { BookQuiz } from '@/presentation/components/book-quiz'

type Period = 'today' | 'week' | 'month'

function getPeriodRange(period: Period): [string, string] {
  const now = new Date()
  const to = now.toISOString().slice(0, 10)
  if (period === 'today') return [to, to]
  if (period === 'week') {
    const monday = new Date(now)
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
    return [monday.toISOString().slice(0, 10), to]
  }
  const thirtyDaysAgo = new Date(now)
  thirtyDaysAgo.setDate(now.getDate() - 29)
  return [thirtyDaysAgo.toISOString().slice(0, 10), to]
}

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes}м`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
}

function formatDayTime(date: Date): string {
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  return `${days[date.getDay()]}, ${formatTime(date)}`
}

const periodLabel: Record<Period, string> = { today: 'Сегодня', week: 'Неделя', month: '30 дней' }

interface BookSessions {
  book: BookData
  sessions: (SessionData & { details: ReadingDetailsData })[]
  totalMs: number
  totalPages: number
}

export function ActivityDetailPage() {
  const { activityId } = useParams<{ activityId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { activities } = useActivities()
  const { books, createBook, finishBook } = useBooks()
  const { sessionRepo } = useRepositories()

  const [period, setPeriod] = useState<Period>('week')
  const [sessions, setSessions] = useState<SessionData[]>([])
  const [readingDetails, setReadingDetails] = useState<ReadingDetailsData[]>([])
  const [allReadingDetails, setAllReadingDetails] = useState<ReadingDetailsData[]>([])
  const [expandedBook, setExpandedBook] = useState<string | null>(null)
  const [showQuiz, setShowQuiz] = useState(false)

  const activity = activities.find((a) => a.id === activityId)
  const isReading = activity?.type === 'reading'

  // Load all reading details once (for current page / progress)
  useEffect(() => {
    if (!activityId || !user || !isReading) return
    sessionRepo.getByActivity(activityId, '2000-01-01', '2099-12-31').then(async (allSessions) => {
      const ids = allSessions.map((x) => x.id)
      if (ids.length === 0) { setAllReadingDetails([]); return }
      const details = await Promise.all(ids.map((id) => sessionRepo.getReadingDetails(id)))
      setAllReadingDetails(details.filter((d): d is ReadingDetailsData => d !== null))
    })
  }, [activityId, user, isReading, sessionRepo])

  const loadData = useCallback(async () => {
    if (!activityId || !user) return
    const [from, to] = getPeriodRange(period)
    const s = await sessionRepo.getByActivity(activityId, from, to)
    setSessions(s)
    if (isReading) {
      const sessionIds = s.map((x) => x.id)
      if (sessionIds.length > 0) {
        const details = await Promise.all(sessionIds.map((id) => sessionRepo.getReadingDetails(id)))
        setReadingDetails(details.filter((d): d is ReadingDetailsData => d !== null))
      } else {
        setReadingDetails([])
      }
    }
  }, [activityId, user, period, sessionRepo, isReading])

  useEffect(() => { loadData() }, [loadData])

  if (!activity) return null

  if (showQuiz) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <BookQuiz
          onComplete={async (title, author, totalPages, _currentPage) => {
            await createBook(title, author, totalPages)
            setShowQuiz(false)
          }}
          onCancel={() => setShowQuiz(false)}
        />
      </main>
    )
  }

  const totalMs = sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const sessionCount = sessions.length

  // Group sessions by book for reading
  const bookSessions: BookSessions[] = isReading
    ? books
        .map((book) => {
          const bookDetails = readingDetails.filter((d) => d.bookId === book.id)
          const bookSessionData = bookDetails
            .map((d) => {
              const session = sessions.find((s) => s.id === d.sessionId)
              return session ? { ...session, details: d } : null
            })
            .filter((x): x is SessionData & { details: ReadingDetailsData } => x !== null)
            .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
          if (bookSessionData.length === 0) return null
          const totalPages = bookSessionData.reduce((sum, s) => {
            const pages = (s.details.endPage ?? s.details.startPage) - s.details.startPage
            return sum + Math.max(pages, 0)
          }, 0)
          return {
            book,
            sessions: bookSessionData,
            totalMs: bookSessionData.reduce((sum, s) => sum + (s.durationMs ?? 0), 0),
            totalPages,
          }
        })
        .filter((x): x is BookSessions => x !== null)
    : []

  const activeBookSessions = bookSessions.filter((bs) => bs.book.status === 'reading')
  const finishedBookSessions = bookSessions.filter((bs) => bs.book.status === 'finished')
  const totalPages = bookSessions.reduce((sum, bs) => sum + bs.totalPages, 0)

  // For non-reading: sort sessions by time desc
  const sortedSessions = [...sessions].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())

  // Current page for a book = max endPage across ALL sessions (not just period)
  function getCurrentPage(bookId: string): number {
    const book = books.find((b) => b.id === bookId)
    const initial = book?.initialPage ?? 0
    const details = allReadingDetails.filter((d) => d.bookId === bookId)
    if (details.length === 0) return initial
    return Math.max(initial, ...details.map((d) => d.endPage ?? d.startPage))
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto space-y-6 pb-24">
      {/* Activity Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/stats')} className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center hover:bg-surface-container-high transition-colors active:scale-95">
          <span className="material-symbols-outlined text-on-surface-variant">arrow_back</span>
        </button>
        <h2 className="text-2xl font-bold font-headline text-on-surface">{activity.name}</h2>
      </div>

      {/* Period Tabs */}
      <div className="flex bg-surface-container-low rounded-xl p-1 gap-1">
        {(['today', 'week', 'month'] as Period[]).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={p === period
              ? 'flex-1 py-2 rounded-lg text-xs font-semibold bg-surface-container-lowest text-primary shadow-sm transition-all'
              : 'flex-1 py-2 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface transition-all'
            }
          >
            {periodLabel[p]}
          </button>
        ))}
      </div>

      {/* Summary Stats */}
      <section className={`grid gap-3 ${isReading ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/15 flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">Время</span>
          <span className="text-xl font-bold text-primary">{formatDuration(totalMs)}</span>
        </div>
        {isReading && (
          <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/15 flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">Страниц</span>
            <span className="text-xl font-bold text-primary">{totalPages}</span>
          </div>
        )}
        <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/15 flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">Сессий</span>
          <span className="text-xl font-bold text-primary">{sessionCount}</span>
        </div>
      </section>

      {/* Reading: timeline + insights + books */}
      {isReading && (() => {
        // Timeline data
        const [from] = getPeriodRange(period)
        const timelineDays: { date: string; ms: number }[] = []
        const td = new Date(from)
        const tdEnd = new Date()
        while (td <= tdEnd) {
          const date = td.toISOString().slice(0, 10)
          const dayMs = sessions.filter((s) => s.date === date).reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
          timelineDays.push({ date, ms: dayMs })
          td.setDate(td.getDate() + 1)
        }
        const maxDayMs = Math.max(...timelineDays.map((x) => x.ms), 1)
        const activityColor = activity.color ?? '#894e58'
        const activeDays = timelineDays.filter((x) => x.ms > 0).length

        const DAY_LABELS_R = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
        function getDayLabelR(date: string): string {
          const dd = new Date(date)
          return DAY_LABELS_R[(dd.getDay() + 6) % 7]
        }

        // Reading insights
        const avgSessionMs = sessionCount > 0 ? Math.round(totalMs / sessionCount) : 0
        const avgPagesPerSession = sessionCount > 0 ? Math.round(totalPages / sessionCount) : 0
        const pagesPerMinute = totalMs > 0 ? Math.round(totalPages / (totalMs / 60000) * 10) / 10 : 0

        // Forecast for active books
        const forecasts = activeBookSessions.map((bs) => {
          const currentPage = getCurrentPage(bs.book.id)
          if (!bs.book.totalPages || currentPage >= bs.book.totalPages) return null
          const remaining = bs.book.totalPages - currentPage
          if (avgPagesPerSession <= 0) return null
          const sessionsNeeded = Math.ceil(remaining / avgPagesPerSession)
          return { title: bs.book.title, sessionsNeeded, remaining }
        }).filter(Boolean) as { title: string; sessionsNeeded: number; remaining: number }[]

        return (
        <>
          {/* Week timeline */}
          {period === 'week' && timelineDays.length > 1 && (
            <section className="bg-surface-container-lowest rounded-xl p-4 shadow-[0_8px_24px_rgba(50,51,49,0.04)] space-y-1.5">
              {[...timelineDays].reverse().map((day) => {
                const isToday = day.date === new Date().toISOString().slice(0, 10)
                const widthPct = maxDayMs > 0 ? (day.ms / maxDayMs) * 100 : 0
                return (
                  <div key={day.date} className="flex items-center gap-3">
                    <span className={`text-[10px] font-bold uppercase tracking-wider w-6 shrink-0 ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                      {getDayLabelR(day.date)}
                    </span>
                    {day.ms > 0 ? (
                      <div className="flex-1 flex gap-0.5 h-6 items-center">
                        <div className="h-full rounded" style={{ backgroundColor: activityColor, width: `${Math.max(widthPct, 5)}%`, minWidth: '16px' }} />
                        <span className="text-[10px] text-on-surface-variant ml-1.5 shrink-0">{formatDuration(day.ms)}</span>
                      </div>
                    ) : (
                      <div className="flex-1 h-6 flex items-center">
                        <div className="w-full h-1 bg-surface-container-high rounded-full" />
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          )}

          {/* Month calendar grid */}
          {period === 'month' && timelineDays.length > 1 && (() => {
            const firstDate = new Date(timelineDays[0].date)
            const startPad = (firstDate.getDay() + 6) % 7
            const cells: ({ date: string; ms: number } | null)[] = [
              ...Array(startPad).fill(null),
              ...timelineDays,
            ]
            while (cells.length % 7 !== 0) cells.push(null)
            const weeks: (typeof cells)[] = []
            for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
            const todayStr = new Date().toISOString().slice(0, 10)

            return (
              <section className="bg-surface-container-lowest rounded-xl p-4 shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {DAY_LABELS_R.map((dl) => (
                    <span key={dl} className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider text-center">{dl}</span>
                  ))}
                </div>
                <div className="space-y-1">
                  {weeks.map((week, wi) => (
                    <div key={wi} className="grid grid-cols-7 gap-1">
                      {week.map((cell, ci) => {
                        if (!cell) return <div key={ci} className="aspect-square rounded" />
                        const intensity = maxDayMs > 0 ? cell.ms / maxDayMs : 0
                        const isToday = cell.date === todayStr
                        const dayNum = new Date(cell.date).getDate()
                        return (
                          <div
                            key={ci}
                            className={`aspect-square rounded flex items-center justify-center ${isToday ? 'ring-1 ring-primary' : ''}`}
                            style={{
                              backgroundColor: cell.ms > 0
                                ? `${activityColor}${Math.round(Math.max(intensity, 0.15) * 255).toString(16).padStart(2, '0')}`
                                : 'var(--color-surface-container-high)',
                            }}
                          >
                            <span className={`text-[9px] font-medium ${cell.ms > 0 && intensity > 0.5 ? 'text-white' : 'text-on-surface-variant'}`}>{dayNum}</span>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </section>
            )
          })()}

          {/* Reading insights */}
          {sessionCount > 0 && (
            <section className="bg-gradient-to-br from-tertiary-fixed to-surface-container-low rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="material-symbols-outlined text-primary-dim text-lg">auto_awesome</span>
                <span className="text-[10px] font-bold text-primary-dim uppercase tracking-widest">Наблюдения</span>
              </div>
              <p className="text-xs text-on-surface leading-relaxed">· Средняя сессия: {formatDuration(avgSessionMs)}, ~{avgPagesPerSession} стр.</p>
              {pagesPerMinute > 0 && (
                <p className="text-xs text-on-surface leading-relaxed">· Скорость: {pagesPerMinute} стр/мин</p>
              )}
              {period !== 'today' && (
                <p className="text-xs text-on-surface leading-relaxed">· Активных дней: {activeDays} из {timelineDays.length}</p>
              )}
              {forecasts.map((f) => (
                <p key={f.title} className="text-xs text-on-surface leading-relaxed">· «{f.title}»: осталось {f.remaining} стр. (~{f.sessionsNeeded} сес.)</p>
              ))}
            </section>
          )}

          {/* Active books */}
          <section>
            <div className="flex items-center justify-between mb-4 px-1">
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container"></span>
                <h3 className="text-lg font-bold font-headline tracking-tight text-on-surface">Мои книги</h3>
              </div>
              <button onClick={() => setShowQuiz(true)} className="text-xs font-semibold text-primary hover:text-primary-dim transition-colors">
                Добавить
              </button>
            </div>

            {activeBookSessions.length === 0 && bookSessions.length === 0 && (
              <p className="text-sm text-on-surface-variant">Нет сессий за этот период</p>
            )}

            {activeBookSessions.map((bs) => {
              const currentPage = getCurrentPage(bs.book.id)
              const progress = bs.book.totalPages ? Math.round((currentPage / bs.book.totalPages) * 100) : null

              return (
                <div key={bs.book.id} className="bg-surface-container-lowest rounded-xl overflow-hidden border border-outline-variant/15 mb-3">
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-primary text-lg">auto_stories</span>
                        <div>
                          <h4 className="font-bold text-on-surface leading-tight">{bs.book.title}</h4>
                          {bs.book.author && <p className="text-xs text-on-surface-variant">{bs.book.author}</p>}
                        </div>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); finishBook(bs.book.id).then(loadData) }}
                        className="text-[10px] font-semibold text-on-surface-variant hover:text-primary transition-colors shrink-0"
                      >
                        Прочитана
                      </button>
                    </div>
                    {bs.book.totalPages ? (
                      <div className="ml-8">
                        <div className="flex justify-between items-end mb-1">
                          <span className="text-[10px] font-bold text-primary">{progress}%</span>
                          <span className="text-[10px] text-on-surface-variant">{currentPage} / {bs.book.totalPages} стр.</span>
                        </div>
                        <div className="w-full bg-surface-container h-1 rounded-full overflow-hidden">
                          <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }}></div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-on-surface-variant ml-8">стр. {currentPage}</p>
                    )}
                  </div>

                  <button
                    onClick={() => setExpandedBook(expandedBook === bs.book.id ? null : bs.book.id)}
                    className="w-full border-t border-outline-variant/10 px-4 py-2.5 flex items-center justify-between hover:bg-surface-container-low transition-colors"
                  >
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">
                      {bs.sessions.length} {bs.sessions.length === 1 ? 'сессия' : 'сессий'} — {formatDuration(bs.totalMs)}
                    </p>
                    <span className="material-symbols-outlined text-on-surface-variant text-lg">
                      {expandedBook === bs.book.id ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>

                  <div className="grid transition-all duration-300 ease-in-out" style={{ gridTemplateRows: expandedBook === bs.book.id ? '1fr' : '0fr' }}>
                    <div className="overflow-hidden">
                      <div className="px-4 pt-2 pb-3 space-y-3">
                        {(() => {
                          const byDay = new Map<string, typeof bs.sessions>()
                          for (const s of bs.sessions) {
                            const list = byDay.get(s.date) ?? []
                            list.push(s)
                            byDay.set(s.date, list)
                          }
                          const DNAMES = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
                          return [...byDay.entries()].map(([date, daySessions]) => {
                            const dd = new Date(date)
                            const dayLabel = `${DNAMES[dd.getDay()]}, ${dd.getDate()}.${String(dd.getMonth() + 1).padStart(2, '0')}`
                            const dayPages = daySessions.reduce((sum, s) => sum + Math.max((s.details.endPage ?? s.details.startPage) - s.details.startPage, 0), 0)
                            return (
                              <div key={date}>
                                <div className="flex justify-between items-center mb-1.5">
                                  <span className="text-[10px] font-semibold text-on-surface-variant">{dayLabel}</span>
                                  <span className="text-[10px] font-bold text-primary">+{dayPages} стр.</span>
                                </div>
                                <div className="space-y-1.5">
                                  {daySessions.map((s) => {
                                    const pages = (s.details.endPage ?? s.details.startPage) - s.details.startPage
                                    return (
                                      <div key={s.id} className="flex items-start gap-2.5 p-2 bg-surface-container-low rounded-lg">
                                        <div className="w-0.5 min-h-[32px] bg-primary-container rounded-full shrink-0 mt-0.5" />
                                        <div className="flex-1 min-w-0">
                                          <div className="flex justify-between items-center">
                                            <span className="text-[11px] text-on-surface">
                                              {formatTime(s.startedAt)}{s.stoppedAt ? ` — ${formatTime(s.stoppedAt)}` : ''}
                                            </span>
                                            <span className="text-[11px] font-semibold text-primary">+{pages}</span>
                                          </div>
                                          {s.details.comment && (
                                            <p className="text-[10px] text-on-surface-variant leading-snug mt-0.5">"{s.details.comment}"</p>
                                          )}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </section>

          {/* Finished books */}
          {finishedBookSessions.length > 0 && (
            <section>
              <div className="flex items-center gap-3 mb-4 px-1">
                <span className="w-1.5 h-1.5 rounded-full bg-outline-variant/30"></span>
                <h3 className="text-lg font-bold font-headline tracking-tight text-on-surface">Прочитано</h3>
              </div>

              <div className="space-y-3">
                {finishedBookSessions.map((bs) => (
                  <div key={bs.book.id} className="bg-surface-container-low rounded-xl overflow-hidden border border-outline-variant/10">
                    <div className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-on-surface-variant/40">auto_stories</span>
                        <div>
                          <h4 className="font-semibold text-sm text-on-surface">{bs.book.title}</h4>
                          {bs.book.author && <p className="text-[11px] text-on-surface-variant">{bs.book.author}</p>}
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                    </div>

                    <button
                      onClick={() => setExpandedBook(expandedBook === bs.book.id ? null : bs.book.id)}
                      className="w-full border-t border-outline-variant/10 px-4 py-2.5 flex items-center justify-between hover:bg-surface-container-high transition-colors"
                    >
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">
                        {bs.sessions.length} {bs.sessions.length === 1 ? 'сессия' : 'сессий'} — {formatDuration(bs.totalMs)}
                      </p>
                      <span className="material-symbols-outlined text-on-surface-variant text-lg">
                        {expandedBook === bs.book.id ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    <div className="grid transition-all duration-300 ease-in-out" style={{ gridTemplateRows: expandedBook === bs.book.id ? '1fr' : '0fr' }}>
                      <div className="overflow-hidden">
                        <div className="px-4 pt-2 pb-3 space-y-2">
                          {bs.sessions.map((s, i) => {
                            const pages = (s.details.endPage ?? s.details.startPage) - s.details.startPage
                            return (
                              <div key={s.id} className="flex items-start gap-3 p-2.5 bg-surface-container-low rounded-lg">
                                <div className={`w-1 min-h-[40px] ${i === 0 ? 'bg-primary' : 'bg-primary-container'} rounded-full flex-shrink-0 mt-0.5`}></div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="text-xs font-semibold text-on-surface">
                                      {formatDayTime(s.startedAt)}{s.stoppedAt ? ` — ${formatTime(s.stoppedAt)}` : ''}
                                    </span>
                                    <span className="text-xs font-bold text-primary">+{pages} стр.</span>
                                  </div>
                                  {s.details.comment && (
                                    <p className="text-[11px] text-on-surface-variant leading-snug">"{s.details.comment}"</p>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
        )
      })()}

      {/* Non-reading */}
      {!isReading && (() => {
        // Group sessions by date
        const byDate = new Map<string, SessionData[]>()
        for (const s of sortedSessions) {
          const list = byDate.get(s.date) ?? []
          list.push(s)
          byDate.set(s.date, list)
        }
        const dayGroups = [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0]))

        // Day timeline
        const [from] = getPeriodRange(period)
        const timelineDays: { date: string; ms: number }[] = []
        const d = new Date(from)
        const end = new Date()
        while (d <= end) {
          const date = d.toISOString().slice(0, 10)
          const dayMs = sortedSessions.filter((s) => s.date === date).reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
          timelineDays.push({ date, ms: dayMs })
          d.setDate(d.getDate() + 1)
        }
        const maxDayMs = Math.max(...timelineDays.map((d) => d.ms), 1)
        const activityColor = activity.color ?? '#894e58'

        // Insights
        const avgMs = sessionCount > 0 ? Math.round(totalMs / sessionCount) : 0
        const longestSession = sortedSessions.reduce((max, s) => Math.max(max, s.durationMs ?? 0), 0)
        const activeDays = timelineDays.filter((d) => d.ms > 0).length

        const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
        const DAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
        function getDayLabel(date: string): string {
          const dd = new Date(date)
          return DAY_LABELS[(dd.getDay() + 6) % 7]
        }
        function formatDate(date: string): string {
          const dd = new Date(date)
          return `${DAYS[dd.getDay()]}, ${dd.getDate()}.${String(dd.getMonth() + 1).padStart(2, '0')}`
        }

        return (
          <>
            {/* Week timeline */}
            {period === 'week' && timelineDays.length > 1 && (
              <section className="bg-surface-container-lowest rounded-xl p-4 shadow-[0_8px_24px_rgba(50,51,49,0.04)] space-y-1.5">
                {[...timelineDays].reverse().map((day) => {
                  const isToday = day.date === new Date().toISOString().slice(0, 10)
                  const widthPct = maxDayMs > 0 ? (day.ms / maxDayMs) * 100 : 0
                  return (
                    <div key={day.date} className="flex items-center gap-3">
                      <span className={`text-[10px] font-bold uppercase tracking-wider w-6 shrink-0 ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                        {getDayLabel(day.date)}
                      </span>
                      {day.ms > 0 ? (
                        <div className="flex-1 flex gap-0.5 h-6 items-center">
                          <div
                            className="h-full rounded"
                            style={{ backgroundColor: activityColor, width: `${Math.max(widthPct, 5)}%`, minWidth: '16px' }}
                          />
                          <span className="text-[10px] text-on-surface-variant ml-1.5 shrink-0">{formatDuration(day.ms)}</span>
                        </div>
                      ) : (
                        <div className="flex-1 h-6 flex items-center">
                          <div className="w-full h-1 bg-surface-container-high rounded-full" />
                        </div>
                      )}
                    </div>
                  )
                })}
              </section>
            )}

            {/* Month calendar grid */}
            {period === 'month' && timelineDays.length > 1 && (() => {
              // Build calendar grid: pad start to Monday
              const firstDate = new Date(timelineDays[0].date)
              const startPad = (firstDate.getDay() + 6) % 7 // days since Monday
              const cells: ({ date: string; ms: number } | null)[] = [
                ...Array(startPad).fill(null),
                ...timelineDays,
              ]
              // Pad end to fill last row
              while (cells.length % 7 !== 0) cells.push(null)
              const weeks: (typeof cells)[] = []
              for (let i = 0; i < cells.length; i += 7) {
                weeks.push(cells.slice(i, i + 7))
              }
              const todayStr = new Date().toISOString().slice(0, 10)

              return (
                <section className="bg-surface-container-lowest rounded-xl p-4 shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
                  {/* Header */}
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {DAY_LABELS.map((dl) => (
                      <span key={dl} className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider text-center">{dl}</span>
                    ))}
                  </div>
                  {/* Weeks */}
                  <div className="space-y-1">
                    {weeks.map((week, wi) => (
                      <div key={wi} className="grid grid-cols-7 gap-1">
                        {week.map((cell, ci) => {
                          if (!cell) return <div key={ci} className="aspect-square rounded" />
                          const intensity = maxDayMs > 0 ? cell.ms / maxDayMs : 0
                          const isToday = cell.date === todayStr
                          const dayNum = new Date(cell.date).getDate()
                          return (
                            <div
                              key={ci}
                              className={`aspect-square rounded flex items-center justify-center ${isToday ? 'ring-1 ring-primary' : ''}`}
                              style={{
                                backgroundColor: cell.ms > 0
                                  ? `${activityColor}${Math.round(Math.max(intensity, 0.15) * 255).toString(16).padStart(2, '0')}`
                                  : 'var(--color-surface-container-high)',
                              }}
                            >
                              <span className={`text-[9px] font-medium ${cell.ms > 0 && intensity > 0.5 ? 'text-white' : 'text-on-surface-variant'}`}>{dayNum}</span>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </section>
              )
            })()}

            {/* Insights */}
            {sessionCount > 0 && (
              <section className="bg-gradient-to-br from-tertiary-fixed to-surface-container-low rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-primary-dim text-lg">auto_awesome</span>
                  <span className="text-[10px] font-bold text-primary-dim uppercase tracking-widest">Наблюдения</span>
                </div>
                <p className="text-xs text-on-surface leading-relaxed">· Средняя сессия: {formatDuration(avgMs)}</p>
                {longestSession > avgMs && (
                  <p className="text-xs text-on-surface leading-relaxed">· Самая длинная: {formatDuration(longestSession)}</p>
                )}
                {period !== 'today' && (
                  <p className="text-xs text-on-surface leading-relaxed">· Активных дней: {activeDays} из {timelineDays.length}</p>
                )}
              </section>
            )}

            {/* Sessions grouped by day */}
            <section>
              <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest px-1 mb-3">Сессии</p>

              {sessionCount === 0 ? (
                <p className="text-sm text-on-surface-variant">Нет сессий за этот период</p>
              ) : (
                <div className="space-y-3">
                  {dayGroups.map(([date, daySessions]) => {
                    const dayTotal = daySessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
                    const isExpanded = expandedBook === date
                    return (
                      <div key={date} className="bg-surface-container-lowest rounded-xl overflow-hidden border border-outline-variant/15">
                        <button
                          onClick={() => setExpandedBook(isExpanded ? null : date)}
                          className="w-full px-4 py-3 flex items-center justify-between hover:bg-surface-container-low transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-on-surface">{formatDate(date)}</span>
                            <span className="text-[10px] text-on-surface-variant">· {daySessions.length} сес.</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary">{formatDuration(dayTotal)}</span>
                            <span className="material-symbols-outlined text-on-surface-variant text-lg">
                              {isExpanded ? 'expand_less' : 'expand_more'}
                            </span>
                          </div>
                        </button>

                        <div className="grid transition-all duration-300 ease-in-out" style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}>
                          <div className="overflow-hidden">
                            <div className="px-4 pt-1 pb-3 space-y-2">
                              {daySessions.map((s, i) => (
                                <div key={s.id} className="flex items-center gap-3 p-2.5 bg-surface-container-low rounded-lg">
                                  <div className={`w-1 h-8 ${i === 0 ? 'bg-primary' : 'bg-primary-container'} rounded-full shrink-0`} />
                                  <span className="text-xs text-on-surface flex-1">
                                    {formatTime(s.startedAt)}{s.stoppedAt ? ` — ${formatTime(s.stoppedAt)}` : ''}
                                  </span>
                                  <span className="text-xs font-bold text-primary">{formatDuration(s.durationMs ?? 0)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        )
      })()}
    </main>
  )
}
