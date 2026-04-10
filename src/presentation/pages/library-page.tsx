import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { BookData } from '@/domain/types'
import { shareMonthImage } from '@/presentation/utils/share-month-image'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'

const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

interface MonthGroup {
  key: string // "YYYY-MM"
  label: string // "Март 2025"
  year: number
  month: number
  books: BookData[]
}

function groupByMonth(books: BookData[]): { grouped: MonthGroup[]; ungrouped: BookData[] } {
  const withDate = books.filter((b) => b.readMonth != null && b.readYear != null)
  const without = books.filter((b) => b.readMonth == null || b.readYear == null)

  const map = new Map<string, MonthGroup>()
  for (const book of withDate) {
    const month = book.readMonth!
    const year = book.readYear!
    const key = `${year}-${String(month).padStart(2, '0')}`
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        year,
        month,
        books: [],
      })
    }
    map.get(key)!.books.push(book)
  }

  const grouped = Array.from(map.values()).sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year
    return b.month - a.month
  })

  return { grouped, ungrouped: without }
}

function StarRating({ rating }: { rating: number | null }) {
  if (rating == null) return null
  return (
    <span className="text-[11px] text-on-surface-variant font-medium">{rating}/10</span>
  )
}

function BookCard({ book }: { book: BookData }) {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => navigate(`/book/${book.id}`)}
      className="w-full flex items-center gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
    >
      {book.coverUrl ? (
        <img
          src={book.coverUrl}
          alt={book.title}
          className="w-10 h-14 object-cover rounded-lg shrink-0"
        />
      ) : (
        <div className="w-10 h-14 rounded-lg bg-primary-container/20 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-primary/60 text-xl">book</span>
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-on-surface text-sm leading-snug line-clamp-2">{book.title}</p>
        {book.author && (
          <p className="text-[12px] text-on-surface-variant mt-0.5 truncate">{book.author}</p>
        )}
        {book.rating != null && (
          <div className="mt-1">
            <StarRating rating={book.rating} />
          </div>
        )}
      </div>
      <span className="material-symbols-outlined text-on-surface-variant/30 text-lg shrink-0">chevron_right</span>
    </button>
  )
}

function AddBookForm({ onAdd, onCancel }: {
  onAdd: (title: string, author: string) => Promise<void>
  onCancel: () => void
}) {
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setLoading(true)
    await onAdd(title.trim(), author.trim())
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 p-4 space-y-3">
      <p className="text-sm font-semibold text-on-surface">Добавить книгу</p>
      <div className="space-y-2">
        <input
          type="text"
          placeholder="Название *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
          autoFocus
        />
        <input
          type="text"
          placeholder="Автор (необязательно)"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
        />
      </div>
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2 rounded-lg border border-outline-variant/30 text-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
        >
          Отмена
        </button>
        <button
          type="submit"
          disabled={!title.trim() || loading}
          className="flex-1 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold disabled:opacity-40 hover:opacity-90 active:scale-[0.98] transition-all"
        >
          {loading ? 'Сохраняем…' : 'Добавить'}
        </button>
      </div>
    </form>
  )
}

export function LibraryPage() {
  const { finishedBooks, loading, createFinishedBook } = useBooks()
  const [showAddForm, setShowAddForm] = useState(false)

  const { grouped, ungrouped } = groupByMonth(finishedBooks)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  async function handleAdd(title: string, author: string) {
    await createFinishedBook({
      title,
      author: author || undefined,
      readMonth: currentMonth,
      readYear: currentYear,
    })
    setShowAddForm(false)
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      {/* Header */}
      <section className="mb-6 flex items-center justify-between">
        <h2 className="font-headline text-2xl font-bold text-on-surface">Прочитано</h2>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container/20 text-primary text-sm font-semibold active:scale-[0.96] transition-all"
        >
          <span className="material-symbols-outlined text-base leading-none">add</span>
          Добавить
        </button>
      </section>

      <PageHintBanner
        hintId="library"
        icon="📚"
        title="Полка прочитанного"
        text="Книги сгруппированы по месяцам. Нажмите на книгу чтобы добавить оценку, заметку или обложку. Иконка «поделиться» рядом с месяцем создаст картинку для друзей."
      />

      {/* Add form */}
      {showAddForm && (
        <section className="mb-6">
          <AddBookForm onAdd={handleAdd} onCancel={() => setShowAddForm(false)} />
        </section>
      )}

      {/* Empty state */}
      {!loading && finishedBooks.length === 0 && !showAddForm && (
        <section className="flex flex-col items-center justify-center pt-20 text-center">
          <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-on-surface-variant/50 text-3xl">library_books</span>
          </div>
          <p className="text-on-surface-variant text-sm">Пока пусто</p>
        </section>
      )}

      {/* Grouped books */}
      <div className="space-y-6">
        {grouped.map((group) => (
          <section key={group.key}>
            <div className="flex items-center justify-between mb-2 px-1">
              <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest">
                {group.label}
              </p>
              <button
                onClick={() => shareMonthImage(group.books, group.month, group.year)}
                className="flex items-center gap-1 text-primary text-xs font-medium active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-sm">share</span>
              </button>
            </div>
            <div className="space-y-2">
              {group.books.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          </section>
        ))}

        {ungrouped.length > 0 && (
          <section>
            <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest mb-2 px-1">
              Без даты
            </p>
            <div className="space-y-2">
              {ungrouped.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
