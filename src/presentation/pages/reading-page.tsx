import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useReadingTimer } from '@/presentation/providers/reading-timer-provider'
import { BookQuiz } from '@/presentation/components/book-quiz'
import { ReadingDetailsData } from '@/domain/types'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'

function getLastPage(
  bookId: string,
  activeBooks: ReturnType<typeof useBooks>['activeBooks'],
  allReadingDetails: ReadingDetailsData[],
): number {
  const book = activeBooks.find((b) => b.id === bookId)
  const initial = book?.initialPage ?? 0
  const bookDetails = allReadingDetails.filter((d) => d.bookId === bookId)
  if (bookDetails.length === 0) return initial
  return Math.max(initial, ...bookDetails.map((d) => d.endPage ?? d.startPage))
}

export function ReadingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { activeBooks, loading, createBook } = useBooks()
  const { sessionRepo, localStore } = useRepositories()
  const { startReading, isRunning } = useReadingTimer()
  const [allReadingDetails, setAllReadingDetails] = useState<ReadingDetailsData[]>([])
  const [showQuiz, setShowQuiz] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    const load = () => {
      sessionRepo.getReadingDetailsByDateRange(user.id, '2000-01-01', '2099-12-31')
        .then((details) => {
          if (active) setAllReadingDetails(details)
        })
        .catch(() => {})
    }
    load()
    const unsubscribe = localStore.subscribe((store) => {
      if (store === 'sessions' || store === 'reading_details' || store === '*') {
        load()
      }
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [user, sessionRepo, localStore, activeBooks])

  function handlePlay(bookId: string) {
    const startPage = getLastPage(bookId, activeBooks, allReadingDetails)
    startReading(bookId, startPage)
  }

  async function handleQuizComplete(title: string, author: string, totalPages: number, currentPage: number) {
    await createBook(title, author, totalPages, currentPage)
    setShowQuiz(false)
  }

  if (showQuiz) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <BookQuiz
          onComplete={handleQuizComplete}
          onCancel={() => setShowQuiz(false)}
        />
      </main>
    )
  }

  if (loading) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <div className="flex items-center justify-center py-16">
          <span className="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
        </div>
      </main>
    )
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      <section className="mb-6">
        <h2 className="font-headline text-2xl font-bold text-on-surface leading-tight">Читаю</h2>
      </section>

      <PageHintBanner
        hintId="reading"
        icon="📖"
        title="Ваши текущие книги"
        text="Здесь книги которые вы читаете прямо сейчас. Нажмите на книгу чтобы увидеть прогресс и историю, или на ▶ чтобы начать сессию чтения."
      />

      {activeBooks.length === 0 ? (
        <section className="flex flex-col items-center justify-center py-16 text-center">
          <span className="material-symbols-outlined text-on-surface-variant/30 text-6xl mb-4">auto_stories</span>
          <p className="text-on-surface-variant text-base mb-6">Пока нет книг</p>
          <button
            onClick={() => setShowQuiz(true)}
            className="px-6 py-3 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-md active:scale-[0.98] transition-all"
          >
            Добавить книгу
          </button>
        </section>
      ) : (
        <>
          <section className="space-y-3 mb-6">
            {activeBooks.map((book) => {
              const lastPage = getLastPage(book.id, activeBooks, allReadingDetails)
              const total = book.totalPages ?? 0
              const progress = total > 0 ? Math.min(lastPage / total, 1) : 0

              return (
                <div
                  key={book.id}
                  onClick={() => navigate(`/book/${book.id}`)}
                  className="w-full flex items-center gap-3 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left cursor-pointer"
                >
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="w-10 h-14 object-cover rounded-md shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-14 bg-primary-container/20 rounded-md flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>book</span>
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-on-surface text-sm truncate">{book.title}</p>
                    {book.author && (
                      <p className="text-xs text-on-surface-variant truncate mt-0.5">{book.author}</p>
                    )}
                    {total > 0 && (
                      <div className="mt-2">
                        <div className="h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${progress * 100}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-on-surface-variant mt-1">{lastPage} / {total} стр.</p>
                      </div>
                    )}
                  </div>

                  {!isRunning && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handlePlay(book.id) }}
                      className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 active:scale-90 transition-all hover:bg-primary/20"
                    >
                      <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                    </button>
                  )}
                </div>
              )
            })}
          </section>

          <button
            onClick={() => setShowQuiz(true)}
            className="w-full flex items-center gap-3 p-3.5 rounded-xl border-2 border-dashed border-outline-variant/30 hover:border-primary/30 hover:bg-surface-container-low transition-all"
          >
            <span className="material-symbols-outlined text-on-surface-variant text-xl">add</span>
            <span className="text-sm font-medium text-on-surface-variant">Добавить книгу</span>
          </button>
        </>
      )}
    </main>
  )
}
