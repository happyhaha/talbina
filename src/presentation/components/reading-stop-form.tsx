import { useState, FormEvent } from 'react'
import { BookCompletionFlow } from '@/presentation/components/book-completion-flow'

interface ReadingStopFormProps {
  bookTitle: string
  sessionMs: number
  lastPage: number
  totalPages: number | null
  onSave: (values: { minutes: number; endPage: number; comment: string | null }) => Promise<void>
  onFinishBook?: () => void | Promise<void>
  onRateBook?: (rating: number | null, readMonth: number, readYear: number) => void | Promise<void>
  onDismiss: () => void | Promise<void>
}

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

export function ReadingStopForm({ bookTitle, sessionMs, lastPage, totalPages, onSave, onFinishBook, onRateBook, onDismiss }: ReadingStopFormProps) {
  const [minutes, setMinutes] = useState(String(Math.round(sessionMs / 60000)))
  const [endPage, setEndPage] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [askFinish, setAskFinish] = useState(false)
  const [finalPage, setFinalPage] = useState(0)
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

  if (askFinish) {
    return (
      <BookCompletionFlow
        bookTitle={bookTitle}
        totalPages={totalPages}
        finalPage={finalPage}
        onFinishBook={onFinishBook}
        onRateBook={onRateBook}
        onDismiss={onDismiss}
      />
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
