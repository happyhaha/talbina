import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useSessions } from '@/presentation/hooks/use-sessions'
import { useBooks } from '@/presentation/hooks/use-books'
import { useRepositories } from '@/presentation/providers/app-provider'
import { TimerDisplay } from '@/presentation/components/timer-display'
import { ReadingStartForm } from '@/presentation/components/reading-start-form'
import { ReadingStopForm } from '@/presentation/components/reading-stop-form'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { ActivityTimeBreakdown, ReadingDetailsData } from '@/domain/types'
import { ACTIVITY_COLORS } from '@/domain/constants'
import { useAuth } from '@/presentation/hooks/use-auth'

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes}м`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

export function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const { activeActivities: activities, loading: activitiesLoading, error: activitiesError } = useActivities()
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()
  const { getByDateRange } = useSessions()
  const { books, activeBooks, createBook, finishBook } = useBooks()
  const { sessionRepo } = useRepositories()
  const [todayBreakdown, setTodayBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [showReadingStart, setShowReadingStart] = useState(false)
  const [showReadingStop, setShowReadingStop] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showComplete, setShowComplete] = useState(false)
  const [lastSessionMs, setLastSessionMs] = useState(0)
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [allReadingDetails, setAllReadingDetails] = useState<ReadingDetailsData[]>([])
  const [currentBookId, setCurrentBookId] = useState<string | null>(null)

  useEffect(() => {
    if (!activitiesLoading && !activitiesError && activities.length === 0) {
      navigate('/onboarding', { replace: true })
    }
  }, [activitiesLoading, activitiesError, activities, navigate])

  useEffect(() => {
    const state = location.state as { resetToHome?: number } | null
    if (state?.resetToHome) {
      setShowConfirm(false)
      setShowReadingStart(false)
      setShowReadingStop(false)
      setSelectedActivityId(null)
      navigate('/', { replace: true, state: null })
    }
  }, [location.state])

  useEffect(() => {
    if (!activeSession) return
    sessionRepo.getReadingDetails(activeSession.id).then((details) => {
      if (details?.bookId) setCurrentBookId(details.bookId)
    })
  }, [activeSession, sessionRepo])

  useEffect(() => {
    if (!user) return
    sessionRepo.getReadingDetailsByDateRange(user.id, '2000-01-01', '2099-12-31').then(setAllReadingDetails)
  }, [user, sessionRepo, books, activeSession])

  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    getByDateRange(today, today).then((sessions) => {
      setTodayBreakdown(calculateTimeByActivity(sessions, activities))
    })
  }, [today, activities, isRunning, getByDateRange])

  const activeActivity = activeSession
    ? activities.find((a) => a.id === activeSession.activityId)
    : null

  const currentBookTitle = currentBookId
    ? (books.find((b) => b.id === currentBookId)?.title ?? 'Книга')
    : 'Книга'

  function handleActivityTap(activityId: string) {
    const activity = activities.find((a) => a.id === activityId)
    setSelectedActivityId(activityId)
    if (activity?.type === 'reading') {
      setShowReadingStart(true)
      return
    }
    setShowConfirm(true)
  }

  function handleConfirmStart() {
    if (!selectedActivityId) return
    if (pendingReadingStart) {
      start(selectedActivityId, pendingReadingStart)
      setPendingReadingStart(null)
    } else {
      start(selectedActivityId)
    }
  }

  const [lastSessionId, setLastSessionId] = useState<string | null>(null)
  const [lastStartPage, setLastStartPage] = useState(0)
  const [pendingReadingStart, setPendingReadingStart] = useState<{ bookId: string; startPage: number } | null>(null)

  function handleStop() {
    const sessionId = activeSession?.id ?? null
    const ms = elapsedMs

    if (activeActivity?.type === 'reading') {
      // Calculate lastPage before stopping
      const currentLastPage = currentBookId
        ? Math.max(...allReadingDetails.filter((d) => d.bookId === currentBookId).map((d) => d.endPage ?? d.startPage), 0)
        : 0
      setLastStartPage(currentLastPage)
      setLastSessionMs(ms)
      setLastSessionId(sessionId)
      stop()
      setShowReadingStop(true)
      return
    }
    setLastSessionMs(ms)
    stop()
    setShowComplete(true)
  }

  const selectedActivity = selectedActivityId ? activities.find((a) => a.id === selectedActivityId) : null


  if (showComplete && selectedActivity) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 pt-14 pb-20 min-h-[80vh]">
        <section className="w-full max-w-md flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full bg-primary-container/20 flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-primary text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
          </div>
          <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight mb-2">Готово!</h2>
          <p className="text-on-surface-variant mb-1">{selectedActivity.name}</p>
          <p className="text-primary font-bold text-lg mb-8">{formatDuration(lastSessionMs)}</p>
          <button
            onClick={() => { setShowComplete(false); setSelectedActivityId(null) }}
            className="px-8 py-3 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-lg active:scale-[0.98] transition-all"
          >
            На главную
          </button>
        </section>
      </main>
    )
  }

  if (showReadingStart) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <ReadingStartForm
          books={activeBooks}
          readingDetails={allReadingDetails}
          onStart={(bookId, startPage) => {
            setPendingReadingStart({ bookId, startPage })
            setCurrentBookId(bookId)
            setShowReadingStart(false)
            setShowConfirm(true)
          }}
          onCreateBook={createBook}
          onCancel={() => setShowReadingStart(false)}
        />
      </main>
    )
  }

  if (showReadingStop) {
    return (
      <div className="fixed inset-0 z-[100] bg-surface">
      <main className="pt-12 px-4 max-w-md mx-auto pb-24">
        <ReadingStopForm
          bookTitle={currentBookTitle}
          sessionMs={lastSessionMs}
          lastPage={lastStartPage}
          totalPages={currentBookId ? (books.find((b) => b.id === currentBookId)?.totalPages ?? null) : null}
          onStop={async (endPage, comment) => {
            if (lastSessionId && currentBookId) {
              await sessionRepo.saveReadingDetails({
                sessionId: lastSessionId,
                bookId: currentBookId,
                startPage: lastStartPage,
                endPage,
                comment,
              })
            }
          }}
          onFinishBook={async () => {
            if (currentBookId) {
              await finishBook(currentBookId)
            }
          }}
          onDismiss={() => {
            setShowReadingStop(false)
            setCurrentBookId(null)
            setLastSessionId(null)
            if (selectedActivityId) {
              navigate(`/stats/${selectedActivityId}`)
              setSelectedActivityId(null)
            }
          }}
        />
      </main>
      </div>
    )
  }

  if ((showConfirm || isRunning) && (selectedActivity || activeActivity)) {
    const activity = activeActivity ?? selectedActivity!
    const todayTime = todayBreakdown.find((b) => b.activityId === activity.id)?.totalMs ?? 0
    return (
      <TimerDisplay
        elapsedMs={elapsedMs}
        activityName={activity.name}
        activityColor={activity.color ?? ACTIVITY_COLORS[0]}
        todayMs={todayTime}
        isRunning={isRunning}
        onStart={handleConfirmStart}
        onStop={handleStop}
        onBack={() => { setShowConfirm(false); setSelectedActivityId(null) }}
      />
    )
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      {/* Header */}
      <section className="mb-6">
        <h2 className="font-headline text-2xl font-bold text-on-surface leading-tight">Чем займёмся сегодня?</h2>
      </section>

      {/* Activities */}
      <section className="mb-10 space-y-2">
        {activities.map((activity) => {
          const color = activity.color ?? ACTIVITY_COLORS[0]
          const todayTime = todayBreakdown.find((b) => b.activityId === activity.id)?.totalMs ?? 0
          return (
            <button
              key={activity.id}
              onClick={() => handleActivityTap(activity.id)}
              className="w-full flex items-center gap-3 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
            >
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <div className="flex-1">
                <span className="font-semibold text-on-surface text-sm">{activity.name}</span>
                {todayTime > 0 && (
                  <p className="text-[11px] text-on-surface-variant mt-0.5">{formatDuration(todayTime)} сегодня</p>
                )}
              </div>
              <span className="material-symbols-outlined text-on-surface-variant/30 text-lg">chevron_right</span>
            </button>
          )
        })}
        <button
          onClick={() => navigate('/onboarding')}
          className="w-full flex items-center gap-3 p-3.5 rounded-xl border-2 border-dashed border-outline-variant/30 hover:border-primary/30 hover:bg-surface-container-low transition-all"
        >
          <div className="w-2.5 h-2.5 rounded-full shrink-0 border-2 border-dashed border-outline-variant/50" />
          <span className="text-sm font-medium text-on-surface-variant">Добавить</span>
        </button>
      </section>

    </main>
  )
}
