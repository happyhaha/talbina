import { useState, FormEvent } from 'react'
import { getTodayLocalDate } from '@/domain/utils/local-date'

export interface SessionFormValues {
  date: string
  minutes: number
  startPage: number
  endPage: number
  comment: string
}

interface SessionFormProps {
  mode: 'add' | 'edit'
  bookTitle: string
  totalPages: number | null
  initial: { date?: string; minutes?: number; startPage?: number; endPage?: number; comment?: string }
  onSubmit: (values: SessionFormValues) => Promise<void>
  onDelete?: () => Promise<void>
  onCancel: () => void
}

const today = getTodayLocalDate

export function SessionForm({ mode, bookTitle, totalPages, initial, onSubmit, onDelete, onCancel }: SessionFormProps) {
  const [date, setDate] = useState(initial.date ?? today())
  const [minutes, setMinutes] = useState(initial.minutes != null ? String(initial.minutes) : '')
  const [startPage, setStartPage] = useState(initial.startPage != null ? String(initial.startPage) : '0')
  const [endPage, setEndPage] = useState(initial.endPage != null ? String(initial.endPage) : '')
  const [comment, setComment] = useState(initial.comment ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const nEnd = Number(endPage)
  const nStart = Number(startPage)
  const overTotal = totalPages != null && endPage !== '' && nEnd > totalPages

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const nMin = Number(minutes)
    if (!Number.isInteger(nMin) || nMin < 1) { setError('Укажите сколько минут читали'); return }
    if (nEnd < nStart) { setError('Конечная страница не может быть меньше начальной'); return }
    if (date > today()) { setError('Дата не может быть в будущем'); return }
    setError(null)
    setLoading(true)
    try {
      await onSubmit({ date, minutes: nMin, startPage: nStart, endPage: nEnd, comment: comment.trim() })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-5">
      <div className="text-center py-4">
        <h2 className="font-headline text-xl font-bold text-on-surface">
          {mode === 'add' ? 'Добавить чтение' : 'Изменить сессию'}
        </h2>
        <p className="text-sm text-on-surface-variant mt-1">{bookTitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Дата</span>
          <input type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setError(null) }}
            className="mt-1 w-full bg-surface-container-lowest rounded-xl py-3 px-4 text-on-surface focus:ring-2 focus:ring-primary-container" />
        </label>

        <label className="block">
          <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Сколько минут</span>
          <input type="number" inputMode="numeric" min={1} value={minutes} placeholder="40"
            onChange={(e) => { setMinutes(e.target.value); setError(null) }}
            className="mt-1 w-full bg-surface-container-lowest rounded-xl py-3 px-4 text-2xl font-bold text-on-surface focus:ring-2 focus:ring-primary-container" />
        </label>

        <div className="flex gap-3">
          <label className="flex-1">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Страница с</span>
            <input type="number" inputMode="numeric" min={0} value={startPage}
              onChange={(e) => { setStartPage(e.target.value); setError(null) }}
              className="mt-1 w-full bg-surface-container-lowest rounded-xl py-3 px-4 text-on-surface focus:ring-2 focus:ring-primary-container" />
          </label>
          <label className="flex-1">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">По</span>
            <input type="number" inputMode="numeric" min={0} value={endPage} placeholder="—"
              onChange={(e) => { setEndPage(e.target.value); setError(null) }}
              className="mt-1 w-full bg-surface-container-lowest rounded-xl py-3 px-4 text-on-surface focus:ring-2 focus:ring-primary-container" />
          </label>
        </div>
        {overTotal && <p className="text-xs text-amber-600">В книге {totalPages} страниц</p>}

        <label className="block">
          <span className="text-sm font-semibold text-on-surface-variant">Комментарий</span>
          <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)}
            placeholder="Мысли, инсайты…"
            className="mt-1 w-full bg-surface-container-lowest rounded-xl p-4 text-on-surface focus:ring-2 focus:ring-primary-container resize-none" />
        </label>

        {error && <p className="text-error text-xs font-medium">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onCancel}
            className="flex-1 py-3 rounded-xl border border-outline-variant/30 text-sm text-on-surface-variant">
            Отмена
          </button>
          <button type="submit" disabled={loading || !minutes || !endPage || startPage === ''}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-semibold disabled:opacity-40">
            {loading ? 'Сохраняю…' : mode === 'add' ? 'Добавить' : 'Сохранить'}
          </button>
        </div>
      </form>

      {onDelete && (
        <button
          onClick={async () => { if (confirm('Удалить эту сессию?')) { setLoading(true); try { await onDelete() } finally { setLoading(false) } } }}
          disabled={loading}
          className="w-full py-2.5 text-sm text-red-500 font-medium disabled:opacity-40"
        >
          Удалить сессию
        </button>
      )}
    </section>
  )
}
