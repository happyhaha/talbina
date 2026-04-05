import { useState, useEffect } from 'react'
import { BookData, ReadingDetailsData } from '@/domain/types'
import { BookQuiz } from './book-quiz'

interface ReadingStartFormProps {
  books: BookData[]
  readingDetails: ReadingDetailsData[]
  onStart: (bookId: string, startPage: number) => void
  onCreateBook: (title: string, author?: string, totalPages?: number) => Promise<void>
  onCancel: () => void
}

export function ReadingStartForm({ books, readingDetails, onStart, onCreateBook, onCancel }: ReadingStartFormProps) {
  const [selectedBookId, setSelectedBookId] = useState(books[0]?.id ?? '')
  const [showQuiz, setShowQuiz] = useState(false)

  useEffect(() => {
    if (books.length > 0 && !books.find(b => b.id === selectedBookId)) {
      setSelectedBookId(books[books.length - 1].id)
    }
  }, [books])

  function getLastPage(bookId: string): number {
    const bookDetails = readingDetails.filter((d) => d.bookId === bookId)
    if (bookDetails.length === 0) return 0
    return Math.max(...bookDetails.map((d) => d.endPage ?? d.startPage))
  }

  function handleStartReading() {
    const startPage = getLastPage(selectedBookId)
    onStart(selectedBookId, startPage)
  }

  async function handleQuizComplete(title: string, author: string, totalPages: number, currentPage: number) {
    await onCreateBook(title, author, totalPages)
    setShowQuiz(false)
    if (currentPage > 0) {
      sessionStorage.setItem('book-start-page', String(currentPage))
    }
  }

  if (showQuiz) {
    return (
      <BookQuiz
        onComplete={handleQuizComplete}
        onCancel={() => setShowQuiz(false)}
      />
    )
  }

  // Override startPage from quiz if set
  function handleStart() {
    const storedPage = sessionStorage.getItem('book-start-page')
    if (storedPage) {
      sessionStorage.removeItem('book-start-page')
      onStart(selectedBookId, Number(storedPage))
    } else {
      handleStartReading()
    }
  }

  return (
    <section>
      <h2 className="font-headline text-2xl font-bold tracking-tight text-on-surface mb-2">Выбери книгу</h2>
      <p className="text-on-surface-variant text-sm mb-6">Продолжи чтение или начни новую историю.</p>

      {/* Book list */}
      <div className="space-y-2 mb-8">
        {books.map((book) => {
          const isSelected = book.id === selectedBookId
          const lastPage = getLastPage(book.id)
          const progress = book.totalPages ? Math.round((lastPage / book.totalPages) * 100) : null
          return (
            <button
              key={book.id}
              type="button"
              onClick={() => setSelectedBookId(book.id)}
              className={`w-full text-left p-4 rounded-xl transition-all active:scale-[0.98] ${isSelected ? 'bg-primary-container/10 border-2 border-primary/20' : 'bg-surface-container-lowest border border-outline-variant/15 hover:bg-surface-container-low'}`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary text-lg">auto_stories</span>
                  <div>
                    <h4 className="font-semibold text-on-surface text-sm">{book.title}</h4>
                    {book.author && <p className="text-[11px] text-on-surface-variant">{book.author}</p>}
                  </div>
                </div>
                {isSelected && (
                  <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                )}
              </div>
              {progress !== null && (
                <div className="mt-2 ml-8">
                  <div className="flex justify-between items-end mb-1">
                    <span className="text-[10px] font-bold text-primary">{progress}%</span>
                    <span className="text-[10px] text-on-surface-variant">стр. {lastPage} из {book.totalPages}</span>
                  </div>
                  <div className="w-full bg-surface-container h-1 rounded-full overflow-hidden">
                    <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }}></div>
                  </div>
                </div>
              )}
            </button>
          )
        })}

        {/* Add button */}
        <button
          type="button"
          onClick={() => setShowQuiz(true)}
          className="w-full p-4 rounded-xl border-2 border-dashed border-outline-variant/30 hover:border-primary/30 hover:bg-surface-container-low transition-all flex items-center gap-3"
        >
          <span className="material-symbols-outlined text-on-surface-variant">add_circle</span>
          <span className="text-sm font-medium text-on-surface-variant">Добавить книгу</span>
        </button>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 h-14 bg-surface-container-high text-primary font-bold rounded-xl active:scale-95 transition-transform">
          Отмена
        </button>
        <button
          onClick={handleStart}
          disabled={!selectedBookId}
          className="flex-[2] h-14 bg-gradient-to-r from-[#894e58] to-[#feb2bd] text-on-primary font-bold rounded-xl shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
          Начать чтение
        </button>
      </div>
    </section>
  )
}
