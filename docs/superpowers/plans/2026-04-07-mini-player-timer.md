# Mini-Player Timer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace full-screen timer with a floating mini-player above bottom navigation, allowing users to navigate the app while reading timer runs.

**Architecture:** Create a ReadingTimerProvider context at App level that manages timer state + book metadata. Render a MiniPlayer component in ProtectedRoute between page content and BottomNav. Remove all timer-related state and rendering from ReadingPage and BookDetailPage — they only call context methods to start reading.

**Tech Stack:** React 18 Context API, existing useTimer hook (reused internally), Tailwind CSS

---

## File Structure

### New files
- **Create:** `src/presentation/providers/reading-timer-provider.tsx` — Context provider: timer state + book info + start/stop methods + stop-form state
- **Create:** `src/presentation/components/mini-player.tsx` — Floating bar above BottomNav: book title, elapsed time, stop button. Also renders ReadingStopForm as modal when stopped.

### Modified files
- **Modify:** `src/presentation/router.tsx` — Add ReadingTimerProvider wrapping ProtectedRoute content, render MiniPlayer
- **Modify:** `src/presentation/pages/reading-page.tsx` — Remove all timer state/rendering, call context's startReading()
- **Modify:** `src/presentation/pages/book-detail-page.tsx` — Remove all timer state/rendering, call context's startReading()
- **Modify:** `src/presentation/components/bottom-nav.tsx` — Add bottom padding when mini-player is visible

### Delete files
- **Delete:** `src/presentation/components/timer-display.tsx` — No longer needed

---

## Task 1: Create ReadingTimerProvider

**Files:**
- Create: `src/presentation/providers/reading-timer-provider.tsx`

- [ ] **Step 1: Create the provider**

```tsx
// src/presentation/providers/reading-timer-provider.tsx
import { createContext, useContext, useState, useCallback } from 'react'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useBooks } from '@/presentation/hooks/use-books'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useRepositories } from '@/presentation/providers/app-provider'
import { ReadingDetailsData } from '@/domain/types'

interface ReadingTimerContextValue {
  // Timer state
  isRunning: boolean
  elapsedMs: number
  currentBookId: string | null
  currentBookTitle: string | null

  // Actions
  startReading: (bookId: string, startPage: number) => void
  stopReading: () => Promise<void>

  // Stop form state
  showStopForm: boolean
  stopFormData: {
    bookTitle: string
    sessionMs: number
    lastPage: number
    totalPages: number | null
    sessionId: string | null
    bookId: string
  } | null
  handleStopFormSave: (endPage: number, comment: string | null) => Promise<void>
  handleStopFormFinishBook: () => Promise<void>
  handleStopFormRate: (rating: number | null, readMonth: number, readYear: number) => Promise<void>
  handleStopFormDismiss: () => void
}

const ReadingTimerContext = createContext<ReadingTimerContextValue | null>(null)

const MIN_SESSION_MS = 30_000

export function ReadingTimerProvider({ children }: { children: React.ReactNode }) {
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()
  const { books, finishBook, updateBookFields, refresh } = useBooks()
  const { activeActivities } = useActivities()
  const { sessionRepo } = useRepositories()

  const [currentBookId, setCurrentBookId] = useState<string | null>(null)
  const [lastStartPage, setLastStartPage] = useState(0)
  const [showStopForm, setShowStopForm] = useState(false)
  const [lastSessionMs, setLastSessionMs] = useState(0)
  const [lastSessionId, setLastSessionId] = useState<string | null>(null)

  const readingActivity = activeActivities.find((a) => a.type === 'reading')
  const currentBook = currentBookId ? books.find((b) => b.id === currentBookId) : null

  // Restore currentBookId from active session on mount
  useState(() => {
    if (activeSession) {
      sessionRepo.getReadingDetails(activeSession.id).then((details) => {
        if (details?.bookId) setCurrentBookId(details.bookId)
      })
    }
  })

  const startReading = useCallback((bookId: string, startPage: number) => {
    if (!readingActivity) return
    setCurrentBookId(bookId)
    setLastStartPage(startPage)
    start(readingActivity.id, { bookId, startPage })
  }, [readingActivity, start])

  const stopReading = useCallback(async () => {
    const sessionId = activeSession?.id ?? null
    const ms = elapsedMs
    await stop()

    if (ms < MIN_SESSION_MS && sessionId) {
      await sessionRepo.delete(sessionId)
      setCurrentBookId(null)
      return
    }

    setLastSessionMs(ms)
    setLastSessionId(sessionId)
    setShowStopForm(true)
  }, [activeSession, elapsedMs, stop, sessionRepo])

  const stopFormData = showStopForm && currentBook ? {
    bookTitle: currentBook.title,
    sessionMs: lastSessionMs,
    lastPage: lastStartPage,
    totalPages: currentBook.totalPages,
    sessionId: lastSessionId,
    bookId: currentBookId!,
  } : null

  const handleStopFormSave = useCallback(async (endPage: number, comment: string | null) => {
    if (lastSessionId && currentBookId) {
      await sessionRepo.saveReadingDetails({
        sessionId: lastSessionId,
        bookId: currentBookId,
        startPage: lastStartPage,
        endPage,
        comment,
      })
    }
  }, [lastSessionId, currentBookId, lastStartPage, sessionRepo])

  const handleStopFormFinishBook = useCallback(async () => {
    if (currentBookId) await finishBook(currentBookId)
  }, [currentBookId, finishBook])

  const handleStopFormRate = useCallback(async (rating: number | null, readMonth: number, readYear: number) => {
    if (currentBookId) await updateBookFields(currentBookId, { rating, readMonth, readYear })
  }, [currentBookId, updateBookFields])

  const handleStopFormDismiss = useCallback(() => {
    refresh()
    setShowStopForm(false)
    setCurrentBookId(null)
    setLastSessionId(null)
  }, [refresh])

  return (
    <ReadingTimerContext.Provider value={{
      isRunning,
      elapsedMs,
      currentBookId,
      currentBookTitle: currentBook?.title ?? null,
      startReading,
      stopReading,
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
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```
Добавить ReadingTimerProvider — контекст таймера чтения
```

---

## Task 2: Create MiniPlayer component

**Files:**
- Create: `src/presentation/components/mini-player.tsx`

- [ ] **Step 1: Create the component**

```tsx
// src/presentation/components/mini-player.tsx
import { useReadingTimer } from '@/presentation/providers/reading-timer-provider'
import { ReadingStopForm } from '@/presentation/components/reading-stop-form'

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`
}

export function MiniPlayer() {
  const {
    isRunning,
    elapsedMs,
    currentBookTitle,
    stopReading,
    showStopForm,
    stopFormData,
    handleStopFormSave,
    handleStopFormFinishBook,
    handleStopFormRate,
    handleStopFormDismiss,
  } = useReadingTimer()

  if (!isRunning && !showStopForm) return null

  return (
    <>
      {/* Mini player bar */}
      {isRunning && (
        <div className="fixed bottom-16 left-0 right-0 z-[60] px-3 pb-1">
          <div className="max-w-md mx-auto bg-primary rounded-2xl shadow-lg px-4 py-3 flex items-center gap-3">
            {/* Pulsing dot */}
            <div className="relative shrink-0">
              <div className="w-2.5 h-2.5 rounded-full bg-on-primary" />
              <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-on-primary animate-ping opacity-50" />
            </div>

            {/* Book title */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-primary truncate">{currentBookTitle ?? 'Чтение'}</p>
            </div>

            {/* Timer */}
            <span className="text-sm font-mono font-bold text-on-primary tabular-nums shrink-0">
              {formatTime(elapsedMs)}
            </span>

            {/* Stop button */}
            <button
              onClick={stopReading}
              className="w-9 h-9 rounded-full bg-on-primary/20 flex items-center justify-center shrink-0 active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined text-on-primary text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>stop</span>
            </button>
          </div>
        </div>
      )}

      {/* Stop form modal */}
      {showStopForm && stopFormData && (
        <div className="fixed inset-0 z-[100] bg-surface">
          <main className="pt-12 px-4 max-w-md mx-auto pb-24">
            <ReadingStopForm
              bookTitle={stopFormData.bookTitle}
              sessionMs={stopFormData.sessionMs}
              lastPage={stopFormData.lastPage}
              totalPages={stopFormData.totalPages}
              onStop={handleStopFormSave}
              onFinishBook={handleStopFormFinishBook}
              onRateBook={handleStopFormRate}
              onDismiss={handleStopFormDismiss}
            />
          </main>
        </div>
      )}
    </>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```
Добавить MiniPlayer — плавающий таймер над навигацией
```

---

## Task 3: Wire into router

**Files:**
- Modify: `src/presentation/router.tsx`

- [ ] **Step 1: Add provider and MiniPlayer to ProtectedRoute**

In router.tsx, import and add:

```tsx
import { ReadingTimerProvider } from '@/presentation/providers/reading-timer-provider'
import { MiniPlayer } from '@/presentation/components/mini-player'
```

Change ProtectedRoute:
```tsx
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === false) return <Navigate to="/welcome" replace />

  return (
    <ReadingTimerProvider>
      <TopAppBar />
      {children}
      <MiniPlayer />
      <BottomNav />
    </ReadingTimerProvider>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```
Подключить ReadingTimerProvider и MiniPlayer в роутер
```

---

## Task 4: Refactor ReadingPage — remove timer rendering

**Files:**
- Modify: `src/presentation/pages/reading-page.tsx`

- [ ] **Step 1: Replace timer logic with context**

Remove imports: `useTimer`, `TimerDisplay`, `ReadingStopForm`, `ACTIVITY_COLORS`, `useActivities`
Add import: `useReadingTimer`

Remove state: `showTimer`, `showStopForm`, `currentBookId`, `lastSessionMs`, `lastSessionId`, `lastStartPage`
Remove: `readingActivity` lookup, `handlePlay`, `handleStop`, `currentBook`
Remove: all conditional renders for `showTimer` and `showStopForm`

Replace `handlePlay` with:
```tsx
const { startReading, isRunning } = useReadingTimer()

function handlePlay(bookId: string) {
  const startPage = getLastPage(bookId, activeBooks, allReadingDetails)
  startReading(bookId, startPage)
}
```

In the book card, replace `readingActivity &&` check with `!isRunning &&` (hide play button if timer already running).

Remove the `formatDuration` helper (no longer needed here).

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```
ReadingPage: убрать встроенный таймер, использовать контекст
```

---

## Task 5: Refactor BookDetailPage — remove timer rendering

**Files:**
- Modify: `src/presentation/pages/book-detail-page.tsx`

- [ ] **Step 1: Replace timer logic with context**

Remove imports: `useTimer`, `TimerDisplay`, `useActivities`, `ACTIVITY_COLORS`
Add import: `useReadingTimer`

Remove state: `showTimer`, `showStopForm`, `lastSessionMs`, `lastSessionId`, `lastStartPage`
Remove: `readingActivity` lookup, `handleStartReading`, `handleStop`
Remove: conditional renders for `showTimer` and `showStopForm`

Replace "Читать" button handler:
```tsx
const { startReading, isRunning } = useReadingTimer()

// In handleStartReading:
function handleStartReading() {
  if (!bookId) return
  const startPage = getLastPage()
  startReading(bookId, startPage)
}
```

Show "Читать" button only when `!isRunning`:
```tsx
{book.status === 'reading' && !isRunning && (
  <button onClick={handleStartReading} ...>Читать</button>
)}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```
BookDetailPage: убрать встроенный таймер, использовать контекст
```

---

## Task 6: Adjust BottomNav padding and delete TimerDisplay

**Files:**
- Modify: `src/presentation/components/bottom-nav.tsx`
- Delete: `src/presentation/components/timer-display.tsx`

- [ ] **Step 1: Delete timer-display.tsx**

```bash
rm src/presentation/components/timer-display.tsx
```

- [ ] **Step 2: Verify no imports remain**

Run: `npx tsc --noEmit`
If errors about timer-display import — they should be gone from Tasks 4-5.

- [ ] **Step 3: Full check**

Run: `npx tsc --noEmit && npx vitest run`
Expected: All pass

- [ ] **Step 4: Commit**

```
Удалить TimerDisplay, таймер теперь в MiniPlayer
```

---

## Task 7: End-to-end verification

- [ ] **Step 1: Full checks**

```bash
npx tsc --noEmit && npx vitest run
```

- [ ] **Step 2: Manual test flow**

Run `npx vite --host` (or use Docker on :5173):
1. Open reading page → tap Play on a book → mini-player appears above bottom nav
2. Navigate to Library → mini-player still visible, timer ticking
3. Navigate to Progress → mini-player still visible
4. Navigate to book detail of another book → mini-player visible, "Читать" button hidden
5. Tap Stop on mini-player → ReadingStopForm opens as modal
6. Fill page + comment → dismiss → mini-player gone, data saved
7. Start again → read < 30 seconds → stop → session auto-deleted, no form shown
