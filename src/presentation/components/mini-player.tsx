import { useEffect, useState } from 'react'
import { useReadingTimer } from '@/presentation/providers/reading-timer-provider'
import { ReadingStopForm } from '@/presentation/components/reading-stop-form'
import { Icon } from '@/presentation/components/icon'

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
    isPaused,
    elapsedMs,
    currentBookTitle,
    stopReading,
    pauseReading,
    resumeReading,
    showStopForm,
    stopFormData,
    handleStopFormSave,
    handleStopFormFinishBook,
    handleStopFormRate,
    handleStopFormDismiss,
  } = useReadingTimer()

  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isRunning) {
      document.documentElement.style.removeProperty('--mini-player-offset')
      return
    }
    document.documentElement.style.setProperty('--mini-player-offset', '4.25rem')
    return () => {
      document.documentElement.style.removeProperty('--mini-player-offset')
    }
  }, [isRunning])

  if (!isRunning && !showStopForm) return null

  return (
    <>
      {/* Mini player bar */}
      {isRunning && (
        <div className="fixed bottom-16 left-0 right-0 z-[60] px-3 pb-1">
          <div className="max-w-md mx-auto bg-primary rounded-2xl shadow-lg px-4 py-3 flex items-center gap-3">
            {/* Pulsing dot */}
            {!isPaused && (
              <div className="relative shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-on-primary" />
                <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-on-primary animate-ping opacity-50" />
              </div>
            )}

            {/* Book title */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-primary truncate">{currentBookTitle ?? 'Чтение'}</p>
            </div>

            {/* Timer */}
            <span className="text-sm font-mono font-bold text-on-primary tabular-nums shrink-0">
              {formatTime(elapsedMs)}
            </span>

            {/* Pause/Resume button */}
            <button
              disabled={busy}
              onClick={async () => { setBusy(true); try { await (isPaused ? resumeReading : pauseReading)() } finally { setBusy(false) } }}
              className="w-9 h-9 rounded-full bg-on-primary/20 flex items-center justify-center shrink-0 active:scale-90 transition-all disabled:opacity-50"
            >
              <Icon name={isPaused ? 'play_arrow' : 'pause'} className="text-on-primary text-lg" filled />
            </button>

            {/* Stop button */}
            <button
              disabled={busy}
              onClick={async () => { setBusy(true); try { await stopReading() } finally { setBusy(false) } }}
              className="w-9 h-9 rounded-full bg-on-primary/20 flex items-center justify-center shrink-0 active:scale-90 transition-all disabled:opacity-50"
            >
              <Icon name="stop" className="text-on-primary text-lg" filled />
            </button>
          </div>
        </div>
      )}

      {/* Stop form modal */}
      {showStopForm && stopFormData && (
        <div className="fixed inset-0 z-[100] bg-surface overflow-y-auto overscroll-contain">
          <main className="pt-12 px-4 max-w-md mx-auto pb-32">
            <ReadingStopForm
              bookTitle={stopFormData.bookTitle}
              sessionMs={stopFormData.sessionMs}
              lastPage={stopFormData.lastPage}
              totalPages={stopFormData.totalPages}
              onSave={handleStopFormSave}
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
