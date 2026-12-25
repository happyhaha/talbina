import { useState, useEffect, useCallback, useRef } from 'react'
import { SessionData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'
import { getElapsedMs, isExpired, pauseSession, resumeSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

export interface UseTimerOptions {
  onExpired?: () => void | Promise<void>
}

export function useTimer(options: UseTimerOptions = {}) {
  const { user } = useAuth()
  const { sessionRepo, localStore } = useRepositories()
  const [activeSession, setActiveSession] = useState<SessionData | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const intervalRef = useRef<number | null>(null)
  const stoppingExpiredRef = useRef(false)
  const handleStopRef = useRef<((readingDetails?: { bookId: string; endPage: number; comment: string | null }) => Promise<SessionData | undefined>) | null>(null)
  const onExpiredRef = useRef(options.onExpired)
  onExpiredRef.current = options.onExpired

  useEffect(() => {
    if (!user) {
      setActiveSession(null)
      return
    }
    let active = true
    const loadActive = () => {
      sessionRepo.getActive(user.id)
        .then((session) => {
          if (active) setActiveSession(session)
        })
        .catch(() => {})
    }
    loadActive()
    const unsubscribe = localStore.subscribe((store) => {
      if (store === 'sessions' || store === '*') {
        loadActive()
      }
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [user, sessionRepo, localStore])

  const startTicking = useCallback((session: SessionData) => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    stoppingExpiredRef.current = false

    function tick() {
      if (isExpired(session)) {
        if (stoppingExpiredRef.current) return
        stoppingExpiredRef.current = true
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
          intervalRef.current = null
        }
        setElapsedMs(getElapsedMs(session))
        if (onExpiredRef.current) {
          void onExpiredRef.current()
        } else {
          void handleStopRef.current?.()
        }
        return
      }
      setElapsedMs(getElapsedMs(session))
    }

    tick()
    if (!stoppingExpiredRef.current) {
      intervalRef.current = window.setInterval(tick, 1000)
    }
  }, [])

  const stopTicking = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!activeSession) {
      stoppingExpiredRef.current = false
      setElapsedMs(0)
      stopTicking()
      return
    }

    if (activeSession.pausedAt) {
      // Paused — show frozen time, no ticking
      stopTicking()
      setElapsedMs(getElapsedMs(activeSession))
      return
    }

    startTicking(activeSession)
    return () => stopTicking()
  }, [activeSession, startTicking, stopTicking])

  const handleStart = useCallback(async (
    activityId: string | null,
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

  const handlePause = useCallback(async () => {
    if (!activeSession || activeSession.pausedAt) return
    const paused = pauseSession(activeSession)
    await sessionRepo.save(paused)
    setActiveSession(paused)
  }, [activeSession, sessionRepo])

  const handleResume = useCallback(async () => {
    if (!activeSession || !activeSession.pausedAt) return
    const resumed = resumeSession(activeSession)
    await sessionRepo.save(resumed)
    setActiveSession(resumed)
  }, [activeSession, sessionRepo])

  handleStopRef.current = handleStop

  return {
    activeSession,
    elapsedMs,
    isRunning: activeSession !== null,
    isPaused: activeSession?.pausedAt !== null && activeSession?.pausedAt !== undefined,
    start: handleStart,
    stop: handleStop,
    pause: handlePause,
    resume: handleResume,
  }
}
