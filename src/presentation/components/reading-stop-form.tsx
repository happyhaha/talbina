import { useState, FormEvent } from 'react'

interface ReadingStopFormProps {
  bookTitle: string
  sessionMs: number
  lastPage: number
  totalPages: number | null
  onSave: (values: { minutes: number; endPage: number; comment: string | null }) => Promise<void>
  onFinishBook?: () => void
  onRateBook?: (rating: number | null, readMonth: number, readYear: number) => void
  onDismiss: () => void
}

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

const CONFETTI_COLORS = ['#894e58', '#feb2bd', '#f4a261', '#e76f51', '#2a9d8f', '#e9c46a', '#264653']

function ConfettiPiece({ index }: { index: number }) {
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length]
  const left = Math.random() * 100
  const delay = Math.random() * 2
  const duration = 2 + Math.random() * 2
  const size = 6 + Math.random() * 6
  const rotation = Math.random() * 360

  return (
    <div
      className="absolute top-0 animate-confetti-fall"
      style={{
        left: `${left}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      }}
    >
      <div
        style={{
          width: size,
          height: size * 0.6,
          backgroundColor: color,
          borderRadius: 2,
          transform: `rotate(${rotation}deg)`,
        }}
      />
    </div>
  )
}

export function ReadingStopForm({ bookTitle, sessionMs, lastPage, totalPages, onSave, onFinishBook, onRateBook, onDismiss }: ReadingStopFormProps) {
  const [minutes, setMinutes] = useState(String(Math.round(sessionMs / 60000)))
  const [endPage, setEndPage] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [askFinish, setAskFinish] = useState(false)
  const [finalPage, setFinalPage] = useState(0)
  const [showBookComplete, setShowBookComplete] = useState(false)
  const [finishRating, setFinishRating] = useState('')
  const [finishMonth] = useState(new Date().getMonth() + 1)
  const [finishYear] = useState(new Date().getFullYear())
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const nMin = Number(minutes)
    if (!Number.isInteger(nMin) || nMin < 1) {
      setError('Укажите сколько минут читали')
      return
    }
    const page = Number(endPage)
    if (page < lastPage) {
      setError(`Страница не может быть меньше ${lastPage}`)
      return
    }
    setError(null)

    setLoading(true)
    try {
      await onSave({ minutes: nMin, endPage: page, comment: comment.trim() || null })
      if (totalPages && page >= totalPages) {
        setFinalPage(page)
        setAskFinish(true)
      } else {
        await onDismiss()
      }
    } finally {
      setLoading(false)
    }
  }

  if (askFinish && !showBookComplete) {
    return (
      <section className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center">
        <div className="text-5xl mb-4">📖</div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">Дочитала «{bookTitle}»?</h2>
        <p className="text-on-surface-variant text-sm mb-8">Страница {finalPage} — это конец книги</p>
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <button
            disabled={loading}
            onClick={async () => { setLoading(true); try { await onFinishBook?.(); setShowBookComplete(true) } finally { setLoading(false) } }}
            className="py-3 rounded-xl bg-primary text-on-primary font-semibold disabled:opacity-50"
          >
            Да, в прочитанные
          </button>
          <button
            disabled={loading}
            onClick={async () => { setLoading(true); try { await onDismiss() } finally { setLoading(false) } }}
            className="py-3 rounded-xl border border-outline-variant/30 text-on-surface-variant"
          >
            Пока нет
          </button>
        </div>
      </section>
    )
  }

  if (showBookComplete) {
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
          <p className="text-on-surface-variant/60 text-sm mb-6">{totalPages} стр.</p>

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

  return (
    <section>
      {/* Hero Completion Section */}
      <div className="py-10 text-center">
        <div className="mb-6 relative inline-block">
          <div className="w-32 h-32 rounded-full bg-gradient-to-tr from-primary to-primary-container flex items-center justify-center mx-auto shadow-sm">
            <span className="material-symbols-outlined text-white text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
          </div>
          <div className="absolute -bottom-2 -right-2 bg-surface-container-lowest p-2 rounded-xl shadow-md">
            <span className="material-symbols-outlined text-primary text-xl">auto_stories</span>
          </div>
        </div>
        <h2 className="font-headline text-3xl font-bold text-on-surface mb-2 tracking-tight">Сессия завершена</h2>
        <p className="text-on-surface-variant font-medium">{bookTitle}</p>
        <p className="text-primary font-bold text-lg mt-1">{formatDuration(sessionMs)}</p>
      </div>

      {/* Form Section */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Minutes */}
        <div className="bg-surface-container-lowest p-6 rounded-xl">
          <label className="text-xs font-bold text-[#894e58] uppercase tracking-widest">Сколько читала</label>
          <div className="flex items-center gap-2 mt-2">
            <input
              className="w-24 bg-surface-container-low rounded-xl py-3 px-4 text-2xl font-bold text-on-surface focus:ring-2 focus:ring-[#feb2bd]"
              type="number"
              inputMode="numeric"
              min={1}
              value={minutes}
              onChange={(e) => { setMinutes(e.target.value); setError(null) }}
            />
            <span className="text-on-surface-variant">мин</span>
          </div>
        </div>

        {/* End page */}
        <div className="bg-surface-container-lowest p-6 rounded-xl shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
          <div className="flex justify-between items-center mb-3">
            <label className="text-xs font-bold text-[#894e58] uppercase tracking-widest">На какой вы странице?</label>
            <span className="text-xs text-on-surface-variant">были на {lastPage}</span>
          </div>
          <div className="relative flex items-center">
            <input
              className="w-full bg-surface-container-low border-none rounded-xl py-4 px-6 text-2xl font-bold focus:ring-2 focus:ring-[#feb2bd] text-on-surface placeholder-on-surface-variant/30 transition-all"
              type="number"
              min={lastPage}
              placeholder={String(lastPage)}
              value={endPage}
              onChange={(e) => { setEndPage(e.target.value); setError(null) }}
              required
            />
            <div className="absolute right-4 text-on-surface-variant/50 flex items-center gap-1">
              <span className="material-symbols-outlined text-lg">auto_stories</span>
            </div>
          </div>
          {error && <p className="text-error text-xs font-medium mt-2">{error}</p>}
          {totalPages != null && Number(endPage) > totalPages && (
            <p className="text-xs text-amber-600 mt-2">В книге {totalPages} страниц</p>
          )}
        </div>

        {/* Comment */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-on-surface-variant ml-1">Комментарий к сессии</label>
          <textarea className="w-full bg-surface-container-lowest border-none rounded-xl p-4 text-on-surface placeholder:text-on-surface-variant/40 focus:ring-2 focus:ring-primary-container transition-all resize-none" placeholder="О чем вы думали во время чтения? Запишите свои инсайты..." rows={4} value={comment} onChange={(e) => setComment(e.target.value)}></textarea>
        </div>

        {/* Submit */}
        <button type="submit" disabled={!endPage || loading} className="w-full py-4 bg-gradient-to-r from-primary to-primary-dim text-on-primary font-bold rounded-xl shadow-lg active:scale-[0.98] transition-all duration-200 tracking-wide uppercase text-sm disabled:opacity-40">
          {loading ? 'Сохраняю...' : 'Завершить'}
        </button>
      </form>
    </section>
  )
}
