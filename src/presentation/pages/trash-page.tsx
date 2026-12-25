import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { BookCover } from '@/presentation/components/book-cover'
import { Icon } from '@/presentation/components/icon'

const MONTH_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
]

function formatDeletedDate(date: Date | null | undefined): string {
  if (!date) return ''
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`
}

export function TrashPage() {
  const navigate = useNavigate()
  const { trashedBooks, restoreBook, permanentlyDeleteBook, emptyTrash } = useBooks()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [emptying, setEmptying] = useState(false)

  async function handleRestore(bookId: string) {
    setBusyId(bookId)
    try {
      await restoreBook(bookId)
    } finally {
      setBusyId(null)
    }
  }

  async function handlePermanentDelete(bookId: string, title: string) {
    if (!window.confirm(`Удалить «${title}» навсегда? Это действие нельзя отменить.`)) return
    setBusyId(bookId)
    try {
      await permanentlyDeleteBook(bookId)
    } finally {
      setBusyId(null)
    }
  }

  async function handleEmptyTrash() {
    if (!window.confirm('Очистить всю корзину навсегда? Восстановить книги будет нельзя.')) return
    setEmptying(true)
    try {
      await emptyTrash()
    } finally {
      setEmptying(false)
    }
  }

  return (
    <main className="pt-16 px-4 max-w-md mx-auto pb-24 space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface transition-colors -ml-1"
      >
        <Icon name="arrow_back" className="text-xl" />
        <span className="text-sm font-medium">Назад</span>
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold font-headline text-on-surface">Корзина</h2>
          <p className="text-xs text-on-surface-variant mt-1">
            Удалённые книги хранятся 30 дней, потом удаляются автоматически.
          </p>
        </div>
        {trashedBooks.length > 0 && (
          <button
            type="button"
            disabled={emptying}
            onClick={handleEmptyTrash}
            className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-500 bg-red-500/10 hover:bg-red-500/15 active:scale-95 transition-all disabled:opacity-50"
          >
            {emptying ? 'Очищаю...' : 'Очистить'}
          </button>
        )}
      </div>

      {trashedBooks.length === 0 ? (
        <section className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center mb-4">
            <Icon name="delete" className="text-on-surface-variant/40 text-3xl" />
          </div>
          <p className="text-on-surface-variant text-sm">Корзина пуста</p>
        </section>
      ) : (
        <section className="space-y-3">
          {trashedBooks.map((book) => {
            const isBusy = busyId === book.id || emptying
            return (
              <div
                key={book.id}
                className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 p-3.5 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <BookCover
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-10 h-14 object-cover rounded-md shrink-0"
                    placeholderClassName="w-10 h-14 bg-primary-container/20 rounded-md flex items-center justify-center shrink-0"
                    iconClassName="text-primary/60 text-xl"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-on-surface text-sm truncate">{book.title}</p>
                    {book.author && (
                      <p className="text-xs text-on-surface-variant truncate mt-0.5">{book.author}</p>
                    )}
                    {book.deletedAt && (
                      <p className="text-[11px] text-on-surface-variant/70 mt-1">
                        Удалена {formatDeletedDate(book.deletedAt)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRestore(book.id)}
                    className="flex-1 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Восстановить
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handlePermanentDelete(book.id, book.title)}
                    className="flex-1 py-2 rounded-lg border border-red-400/40 text-red-500 text-xs font-semibold hover:bg-red-500/5 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Удалить навсегда
                  </button>
                </div>
              </div>
            )
          })}
        </section>
      )}
    </main>
  )
}
