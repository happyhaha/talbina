import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useBooks } from '@/presentation/hooks/use-books'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useRepositories } from '@/presentation/providers/app-provider'
import { editReadingSession } from '@/application/usecases/manage-reading-session'
import { getElapsedMs } from '@/domain/entities/session'
import { BookData } from '@/domain/types'

interface StopFormData {
  bookTitle: string
  sessionMs: number
  lastPage: number
  totalPages: number | null
  sessionId: string | null
  bookId: string
}

interface ReadingTimerContextValue {
  isRunning: boolean
  isPaused: boolean
  elapsedMs: number
  currentBookId: string | null
  currentBookTitle: string | null
  startReading: (bookId: string, startPage: number) => void
  stopReading: () => Promise<void>
  pauseReading: () => Promise<void>
  resumeReading: () => Promise<void>
  showStopForm: boolean
  stopFormData: StopFormData | null
  handleStopFormSave: (v: { minutes: number; endPage: number; comment: string | null }) => Promise<void>
  handleStopFormFinishBook: () => Promise<void>
  handleStopFormRate: (rating: number | null, readMonth: number, readYear: number) => Promise<void>
  handleStopFormDismiss: () => void
}

const ReadingTimerContext = createContext<ReadingTimerContextValue | null>(null)

const MIN_SESSION_MS = 30_000

export function ReadingTimerProvider({ children }: { children: React.ReactNode }) {
  const stopReadingRef = useRef<(() => Promise<void>) | null>(null)
  const { activeSession, elapsedMs, isRunning, isPaused, start, stop, pause, resume } = useTimer({
    onExpired: () => {
      void stopReadingRef.current?.()
    },
  })
  const { books, finishBook, updateBookFields, refresh } = useBooks()
  const { activeActivities } = useActivities()
  const { sessionRepo, bookRepo } = useRepositories()

  const [currentBookId, setCurrentBookId] = useState<string | null>(null)
  const [lastStartPage, setLastStartPage] = useState(0)
  const [showStopForm, setShowStopForm] = useState(false)
  const [lastSessionMs, setLastSessionMs] = useState(0)
  const [lastSessionId, setLastSessionId] = useState<string | null>(null)
  const [resolvedBook, setResolvedBook] = useState<BookData | null>(null)

  const readingActivity = activeActivities.find((a) => a.type === 'reading')
  const currentBook = currentBookId
    ? books.find((b) => b.id === currentBookId) ?? resolvedBook
    : null

  // Restore currentBookId from active session on mount
  useEffect(() => {
    if (activeSession && !currentBookId) {
      sessionRepo.getReadingDetails(activeSession.id).then(async (details) => {
        if (details?.bookId) {
          setCurrentBookId(details.bookId)
          setLastStartPage(details.startPage)
          const book = await bookRepo.getById(details.bookId)
          if (book) setResolvedBook(book)
        }
      }).catch(() => {})
    }
  }, [activeSession, currentBookId, sessionRepo, bookRepo])

  const startReading = useCallback((bookId: string, startPage: number) => {
    if (!readingActivity) return
    setCurrentBookId(bookId)
    setLastStartPage(startPage)
    start(readingActivity.id, { bookId, startPage }).catch((err) => {
      console.error('Failed to start reading session:', err)
      setCurrentBookId(null)
      setLastStartPage(0)
    })
  }, [readingActivity, start])

  const stopReading = useCallback(async () => {
    const sessionId = activeSession?.id ?? null
    const ms = Math.max(elapsedMs, activeSession ? getElapsedMs(activeSession) : 0)
    let bookId = currentBookId
    let startPage = lastStartPage
    if (!bookId && sessionId) {
      const details = await sessionRepo.getReadingDetails(sessionId)
      if (details?.bookId) {
        bookId = details.bookId
        startPage = details.startPage
        setCurrentBookId(bookId)
        setLastStartPage(startPage)
      }
    }
    await stop()

    if (ms < MIN_SESSION_MS && sessionId) {
      await sessionRepo.delete(sessionId)
      setCurrentBookId(null)
      setResolvedBook(null)
      return
    }

    if (bookId) {
      const fresh = books.find((b) => b.id === bookId) ?? await bookRepo.getById(bookId)
      setResolvedBook(fresh ?? null)
    }
    await refresh()

    setLastSessionMs(ms)
    setLastSessionId(sessionId)
    setShowStopForm(true)
  }, [activeSession, elapsedMs, stop, sessionRepo, currentBookId, lastStartPage, books, bookRepo, refresh])

  stopReadingRef.current = stopReading

  const stopFormData: StopFormData | null = showStopForm && currentBook && currentBookId ? {
    bookTitle: currentBook.title,
    sessionMs: lastSessionMs,
    lastPage: lastStartPage,
    totalPages: currentBook.totalPages,
    sessionId: lastSessionId,
    bookId: currentBookId,
  } : null

  const handleStopFormSave = useCallback(async (v: { minutes: number; endPage: number; comment: string | null }) => {
    if (lastSessionId && currentBookId) {
      await editReadingSession(sessionRepo, {
        sessionId: lastSessionId,
        bookId: currentBookId,
        durationMs: v.minutes * 60000,
        startPage: lastStartPage,
        endPage: v.endPage,
        comment: v.comment,
      })
    }
  }, [lastSessionId, currentBookId, lastStartPage, sessionRepo])

  const handleStopFormFinishBook = useCallback(async () => {
    if (currentBookId) await finishBook(currentBookId)
  }, [currentBookId, finishBook])

  const handleStopFormRate = useCallback(async (rating: number | null, readMonth: number, readYear: number) => {
    if (currentBookId) await updateBookFields(currentBookId, { rating, readMonth, readYear })
  }, [currentBookId, updateBookFields])

  const pauseReading = useCallback(async () => {
    await pause()
  }, [pause])

  const resumeReading = useCallback(async () => {
    await resume()
  }, [resume])

  const handleStopFormDismiss = useCallback(async () => {
    await refresh()
    setShowStopForm(false)
    setCurrentBookId(null)
    setLastSessionId(null)
    setResolvedBook(null)
  }, [refresh])

  return (
    <ReadingTimerContext.Provider value={{
      isRunning,
      isPaused,
      elapsedMs,
      currentBookId,
      currentBookTitle: currentBook?.title ?? null,
      startReading,
      stopReading,
      pauseReading,
      resumeReading,
      showStopForm,
      stopFormData,
      handleStopFormSave,
      handleStopFormFinishBook,
      handleStopFormRate,
      handleStopFormDismiss,
    }}>
      {children}
    </ReadingTimerContext.Provider>
  )
}

export function useReadingTimer() {
  const ctx = useContext(ReadingTimerContext)
  if (!ctx) throw new Error('useReadingTimer must be inside ReadingTimerProvider')
  return ctx
}
