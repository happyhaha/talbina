import { useState, useEffect, useCallback, useRef } from 'react'
import { SessionData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'
import { getElapsedMs, isExpired } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

export function useTimer() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const [activeSession, setActiveSession] = useState<SessionData | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const intervalRef = useRef<number | null>(null)
  const handleStopRef = useRef<((readingDetails?: { bookId: string; endPage: number; comment: string | null }) => Promise<SessionData | undefined>) | null>(null)

  useEffect(() => {
    if (!user) return
    sessionRepo.getActive(user.id).then(setActiveSession).catch(() => {})
  }, [user, sessionRepo])

  useEffect(() => {
    if (!activeSession) {
      setElapsedMs(0)
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    function tick() {
      if (activeSession && isExpired(activeSession)) {
        handleStopRef.current?.()
        return
      }
      setElapsedMs(activeSession ? getElapsedMs(activeSession) : 0)
    }

    tick()
    intervalRef.current = window.setInterval(tick, 1000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [activeSession])

  const handleStart = useCallback(async (
    activityId: string,
    readingDetails?: { bookId: string; startPage: number }
  ) => {
    if (!user) return
    const session = await startTimer(sessionRepo, { userId: user.id, activityId })

    if (readingDetails) {
      const details = createReadingDetails({
        sessionId: session.id,
        bookId: readingDetails.bookId,
        startPage: readingDetails.startPage,
        endPage: null,
        comment: null,
      })
      await sessionRepo.saveReadingDetails(details)
    }

    setActiveSession(session)
  }, [user, sessionRepo])

  const handleStop = useCallback(async (
    readingDetails?: { bookId: string; endPage: number; comment: string | null }
  ) => {
    if (!user) return
    const stopped = await stopTimer(sessionRepo, {
      userId: user.id,
      readingDetails,
    })
    setActiveSession(null)
    return stopped
  }, [user, sessionRepo])

  handleStopRef.current = handleStop

  return {
    activeSession,
    elapsedMs,
    isRunning: activeSession !== null,
    start: handleStart,
    stop: handleStop,
  }
}
