interface TimerDisplayProps {
  elapsedMs: number
  activityName: string
  activityIcon: string
  onStop: () => void
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}

export function TimerDisplay({ elapsedMs, activityName, activityIcon, onStop }: TimerDisplayProps) {
  return (
    <div className="timer-display">
      <div className="timer-display__activity">
        <span className="timer-display__icon">{activityIcon}</span>
        <span className="timer-display__name">{activityName}</span>
      </div>
      <div className="timer-display__time">{formatTime(elapsedMs)}</div>
      <button className="timer-display__stop" onClick={onStop}>Стоп</button>
    </div>
  )
}
