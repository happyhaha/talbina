interface TimerDisplayProps {
  elapsedMs: number
  activityName: string
  activityColor: string
  todayMs: number
  isRunning: boolean
  onStart: () => void
  onStop: () => void
  onBack: () => void
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes}м`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

export function TimerDisplay({ elapsedMs, activityName, activityColor, todayMs, isRunning, onStart, onStop, onBack }: TimerDisplayProps) {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 pt-24 pb-20 overflow-hidden relative min-h-[80vh]">
      {/* Abstract Background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
        <div className="absolute top-1/4 -left-12 w-64 h-64 bg-primary-container/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 -right-12 w-80 h-80 bg-secondary-container/30 rounded-full blur-3xl"></div>
      </div>

      <section className="relative z-10 w-full max-w-md flex flex-col items-center text-center">
        {/* Activity info */}
        <div className="mb-10">
          <div className="flex items-center justify-center gap-2.5 mb-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: activityColor }} />
            <span className="font-medium text-on-surface">{activityName}</span>
          </div>
          {!isRunning && (
            <p className="text-on-surface-variant text-sm">
              {todayMs > 0 ? `Сегодня: ${formatDuration(todayMs)}` : 'Сегодня пока ничего'}
            </p>
          )}
        </div>

        {/* Timer */}
        <div className="mb-12">
          <h2 className="font-headline font-extrabold text-7xl md:text-8xl tracking-tighter text-on-surface">
            {formatTime(elapsedMs)}
          </h2>
        </div>

        {/* Play / Stop button */}
        {isRunning ? (
          <button
            onClick={onStop}
            className="w-28 h-28 rounded-full bg-gradient-to-br from-primary to-primary-container text-on-primary flex items-center justify-center shadow-lg active:scale-95 transition-all duration-200"
          >
            <span className="material-symbols-outlined text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>stop_circle</span>
          </button>
        ) : (
          <button
            onClick={onStart}
            className="w-28 h-28 rounded-full bg-[#3d7a5f] text-white flex items-center justify-center shadow-lg active:scale-95 transition-all duration-200"
          >
            <span className="material-symbols-outlined text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
          </button>
        )}

        {/* Back (only before start) */}
        {!isRunning && (
          <button onClick={onBack} className="mt-10 text-sm text-on-surface-variant/60 hover:text-on-surface transition-colors">
            Назад
          </button>
        )}
      </section>
    </main>
  )
}
