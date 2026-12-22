import { useMemo, useState } from 'react'

export interface BookCompletionFlowProps {
  bookTitle: string
  totalPages: number | null
  finalPage?: number | null
  initialMonth?: number
  initialYear?: number
  onFinishBook?: () => void | Promise<void>
  onRateBook?: (rating: number | null, readMonth: number, readYear: number) => void | Promise<void>
  onDismiss: () => void | Promise<void>
}

const CONFETTI_COLORS = ['#894e58', '#feb2bd', '#f4a261', '#e76f51', '#2a9d8f', '#e9c46a', '#264653']

function ConfettiPiece({ index }: { index: number }) {
  const style = useMemo(() => {
    const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length]
    const left = Math.random() * 100
    const delay = Math.random() * 2
    const duration = 2 + Math.random() * 2
    const size = 6 + Math.random() * 6
    const rotation = Math.random() * 360

    return {
      wrapper: {
        left: `${left}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      },
      piece: {
        width: size,
        height: size * 0.6,
        backgroundColor: color,
        borderRadius: 2,
        transform: `rotate(${rotation}deg)`,
      },
    }
  }, [index])

  return (
    <div className="absolute top-0 animate-confetti-fall" style={style.wrapper}>
      <div style={style.piece} />
    </div>
  )
}

export function BookCompletionFlow({
  bookTitle,
  totalPages,
  finalPage,
  initialMonth,
  initialYear,
  onFinishBook,
  onRateBook,
  onDismiss,
}: BookCompletionFlowProps) {
  const [showBookComplete, setShowBookComplete] = useState(false)
  const [finishRating, setFinishRating] = useState('')
  const [finishMonth] = useState(() => initialMonth ?? new Date().getMonth() + 1)
  const [finishYear] = useState(() => initialYear ?? new Date().getFullYear())
  const [loading, setLoading] = useState(false)

  if (!showBookComplete) {
    return (
      <section className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center">
        <div className="text-5xl mb-4">📖</div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">Дочитала «{bookTitle}»?</h2>
        <p className="text-on-surface-variant text-sm mb-8">
          {finalPage != null ? `Страница ${finalPage} — это конец книги` : 'Перенести книгу в «Прочитанные»?'}
        </p>
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <button
            disabled={loading}
            onClick={async () => {
              setLoading(true)
              try {
                await onFinishBook?.()
                setShowBookComplete(true)
              } finally {
                setLoading(false)
              }
            }}
            className="py-3 rounded-xl bg-primary text-on-primary font-semibold disabled:opacity-50"
          >
            Да, в прочитанные
          </button>
          <button
            disabled={loading}
            onClick={async () => {
              setLoading(true)
              try {
                await onDismiss()
              } finally {
                setLoading(false)
              }
            }}
            className="py-3 rounded-xl border border-outline-variant/30 text-on-surface-variant"
          >
            Пока нет
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="flex flex-col items-center justify-center min-h-[80vh] px-4 text-center relative overflow-hidden">
      {/* Confetti */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {Array.from({ length: 40 }).map((_, i) => (
          <ConfettiPiece key={i} index={i} />
        ))}
      </div>

      <div className="relative z-10">
        <div className="text-7xl mb-6">🎉</div>
        <h2 className="font-headline text-3xl font-bold text-on-surface mb-3 tracking-tight">
          Книга прочитана!
        </h2>
        <p className="text-on-surface-variant text-lg font-medium mb-2">{bookTitle}</p>
        {totalPages != null && (
          <p className="text-on-surface-variant/60 text-sm mb-6">{totalPages} стр.</p>
        )}

        <div className="mb-8 w-full max-w-xs mx-auto">
          <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-2 block">Оценка (1–10)</label>
          <input
            type="number"
            min={1}
            max={10}
            value={finishRating}
            onChange={(e) => setFinishRating(e.target.value)}
            placeholder="—"
            className="w-full px-4 py-3 rounded-xl bg-surface-container-lowest border border-outline-variant/15 text-center text-lg font-bold text-on-surface focus:outline-none focus:border-primary/50"
          />
        </div>

        <button
          disabled={loading}
          onClick={async () => {
            setLoading(true)
            try {
              await onRateBook?.(finishRating ? Number(finishRating) : null, finishMonth, finishYear)
              await onDismiss()
            } finally {
              setLoading(false)
            }
          }}
          className="px-8 py-3 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-lg active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? 'Сохраняю...' : 'Готово'}
        </button>
      </div>
    </section>
  )
}
