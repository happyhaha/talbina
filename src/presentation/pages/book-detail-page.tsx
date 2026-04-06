import { useState, useEffect, FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useActivities } from '@/presentation/hooks/use-activities'
import { TimerDisplay } from '@/presentation/components/timer-display'
import { ReadingStopForm } from '@/presentation/components/reading-stop-form'
import { SessionData, ReadingDetailsData } from '@/domain/types'
import { ACTIVITY_COLORS } from '@/domain/constants'

const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

const MONTH_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
]

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

function pluralizeSessions(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return `${n} сессия`
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return `${n} сессии`
  return `${n} сессий`
}

interface DiaryEntry {
  session: SessionData
  details: ReadingDetailsData
}

export function BookDetailPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { books, updateBookFields, finishBook, refresh } = useBooks()
  const { sessionRepo } = useRepositories()
  const { activeActivities } = useActivities()
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()

  const book = books.find((b) => b.id === bookId)

  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([])
  const [showEdit, setShowEdit] = useState(false)
  const [showTimer, setShowTimer] = useState(false)
  const [showStopForm, setShowStopForm] = useState(false)
  const [lastSessionMs, setLastSessionMs] = useState(0)
  const [lastSessionId, setLastSessionId] = useState<string | null>(null)
  const [lastStartPage, setLastStartPage] = useState(0)

  // Edit form state
  const [editTitle, setEditTitle] = useState('')
  const [editAuthor, setEditAuthor] = useState('')
  const [editRating, setEditRating] = useState('')
  const [editMonth, setEditMonth] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editCoverUrl, setEditCoverUrl] = useState('')
  const [editNote, setEditNote] = useState('')

  const readingActivity = activeActivities.find((a) => a.type === 'reading')

  useEffect(() => {
    if (!user || !bookId) return
    sessionRepo.getReadingDetailsByDateRange(user.id, '2000-01-01', '2099-12-31').then(async (allDetails) => {
      const bookDetails = allDetails.filter((d) => d.bookId === bookId)
      const entries = await Promise.all(
        bookDetails.map(async (details) => {
          const session = await sessionRepo.getById(details.sessionId)
          return session ? { session, details } : null
        })
      )
      const valid = entries.filter((e): e is DiaryEntry => e !== null)
      valid.sort((a, b) => b.session.startedAt.getTime() - a.session.startedAt.getTime())
      setDiaryEntries(valid)
    })
  }, [user, bookId, sessionRepo, isRunning])

  function getLastPage(): number {
    if (!book) return 0
    const initial = book.initialPage ?? 0
    const pages = diaryEntries.map((e) => e.details.endPage ?? e.details.startPage)
    if (pages.length === 0) return initial
    return Math.max(initial, ...pages)
  }

  function openEdit() {
    if (!book) return
    setEditTitle(book.title)
    setEditAuthor(book.author ?? '')
    setEditRating(book.rating != null ? String(book.rating) : '')
    setEditMonth(book.readMonth != null ? String(book.readMonth) : '')
    setEditYear(book.readYear != null ? String(book.readYear) : '')
    setEditCoverUrl(book.coverUrl ?? '')
    setEditNote(book.note ?? '')
    setShowEdit(true)
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault()
    if (!bookId) return
    await updateBookFields(bookId, {
      title: editTitle.trim() || undefined,
      author: editAuthor.trim() || undefined,
      rating: editRating ? Number(editRating) : null,
      readMonth: editMonth ? Number(editMonth) : undefined,
      readYear: editYear ? Number(editYear) : undefined,
      coverUrl: editCoverUrl.trim() || null,
      note: editNote.trim() || null,
    })
    setShowEdit(false)
  }

  function handleStartReading() {
    if (!readingActivity || !bookId) return
    const startPage = getLastPage()
    setLastStartPage(startPage)
    start(readingActivity.id, { bookId, startPage })
    setShowTimer(true)
  }

  async function handleStop() {
    const sessionId = activeSession?.id ?? null
    const ms = elapsedMs
    setLastSessionMs(ms)
    setLastSessionId(sessionId)
    await stop()

    if (ms < 30000 && sessionId) {
      await sessionRepo.delete(sessionId)
      setShowTimer(false)
      return
    }
    setShowTimer(false)
    setShowStopForm(true)
  }

  if (!book) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <p className="text-on-surface-variant">Книга не найдена</p>
      </main>
    )
  }

  const lastPage = getLastPage()
  const totalPages = book.totalPages
  const progressPercent = totalPages && totalPages > 0 ? Math.min(100, Math.round((lastPage / totalPages) * 100)) : 0
  const completedSessions = diaryEntries.filter((e) => e.session.durationMs != null)
  const totalMs = completedSessions.reduce((sum, e) => sum + (e.session.durationMs ?? 0), 0)
  const totalPages_ = diaryEntries.reduce((sum, e) => sum + Math.max(0, (e.details.endPage ?? e.details.startPage) - e.details.startPage), 0)

  // Insights (reading only)
  const avgPagesPerMs = totalMs > 0 && totalPages_ > 0 ? totalPages_ / totalMs : null
  const avgPagesPerSession = completedSessions.length > 0 ? totalPages_ / completedSessions.length : null
  const avgMsPerSession = completedSessions.length > 0 ? totalMs / completedSessions.length : null
  const pagesLeft = totalPages && totalPages > lastPage ? totalPages - lastPage : null
  const sessionsToFinish = avgPagesPerSession && avgPagesPerSession > 0 && pagesLeft != null
    ? Math.ceil(pagesLeft / avgPagesPerSession)
    : null

  if (showTimer && (showTimer || isRunning)) {
    return (
      <TimerDisplay
        elapsedMs={elapsedMs}
        activityName={book.title}
        activityColor={readingActivity?.color ?? ACTIVITY_COLORS[0]}
        todayMs={0}
        isRunning={isRunning}
        onStart={() => {}}
        onStop={handleStop}
        onBack={() => { setShowTimer(false) }}
      />
    )
  }

  if (showStopForm) {
    return (
      <div className="fixed inset-0 z-[100] bg-surface">
        <main className="pt-12 px-4 max-w-md mx-auto pb-24">
          <ReadingStopForm
            bookTitle={book.title}
            sessionMs={lastSessionMs}
            lastPage={lastStartPage}
            totalPages={book.totalPages}
            onStop={async (endPage, comment) => {
              if (lastSessionId && bookId) {
                await sessionRepo.saveReadingDetails({
                  sessionId: lastSessionId,
                  bookId,
                  startPage: lastStartPage,
                  endPage,
                  comment,
                })
              }
            }}
            onFinishBook={async () => {
              if (bookId) await finishBook(bookId)
            }}
            onDismiss={async () => {
              await refresh()
              setShowStopForm(false)
              setLastSessionId(null)
            }}
          />
        </main>
      </div>
    )
  }

  return (
    <main className="pt-16 px-4 max-w-md mx-auto pb-24">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface transition-colors mb-6 -ml-1"
      >
        <span className="material-symbols-outlined text-xl">arrow_back</span>
        <span className="text-sm font-medium">Назад</span>
      </button>

      {/* Book header */}
      <section className="flex gap-4 mb-6">
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={book.title}
            className="w-20 h-28 object-cover rounded-xl shrink-0 shadow-md"
          />
        ) : (
          <div className="w-20 h-28 rounded-xl bg-primary-container/20 flex items-center justify-center shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-primary/60 text-3xl">book</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h1 className="font-headline text-xl font-bold text-on-surface leading-snug">{book.title}</h1>
            <button
              onClick={openEdit}
              className="shrink-0 w-8 h-8 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base">edit</span>
            </button>
          </div>
          {book.author && (
            <p className="text-sm text-on-surface-variant mt-1">{book.author}</p>
          )}
          {book.rating != null && (
            <p className="text-sm font-semibold text-primary mt-1">{book.rating}/10</p>
          )}
          {book.readMonth != null && book.readYear != null && (
            <p className="text-xs text-on-surface-variant/70 mt-1">
              {MONTH_NAMES[book.readMonth - 1]} {book.readYear}
            </p>
          )}
        </div>
      </section>

      {/* Progress bar (reading only) */}
      {book.status === 'reading' && totalPages && (
        <section className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-on-surface-variant">{lastPage} из {totalPages} стр</span>
            <span className="text-sm font-semibold text-primary">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 bg-surface-container-low rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </section>
      )}

      {/* Read button (reading only, not running) */}
      {book.status === 'reading' && !isRunning && readingActivity && (
        <section className="mb-6">
          <button
            onClick={handleStartReading}
            className="w-full py-3.5 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
            Читать
          </button>
        </section>
      )}

      {/* Note */}
      {book.note && (
        <section className="mb-6 p-4 rounded-xl bg-tertiary-container/10 border border-tertiary-container/20">
          <p className="text-sm italic text-on-surface-variant leading-relaxed">{book.note}</p>
        </section>
      )}

      {/* Insights (reading only, with sessions) */}
      {book.status === 'reading' && completedSessions.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
            <h2 className="font-headline text-base font-bold text-on-surface">Наблюдения</h2>
          </div>
          <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 divide-y divide-outline-variant/10">
            {avgPagesPerMs != null && (
              <div className="px-4 py-3 flex justify-between items-center">
                <span className="text-sm text-on-surface-variant">Скорость</span>
                <span className="text-sm font-semibold text-on-surface">
                  {(avgPagesPerMs * 60000).toFixed(1)} стр/мин
                </span>
              </div>
            )}
            {avgPagesPerSession != null && avgMsPerSession != null && (
              <div className="px-4 py-3 flex justify-between items-center">
                <span className="text-sm text-on-surface-variant">За сессию</span>
                <span className="text-sm font-semibold text-on-surface">
                  {Math.round(avgPagesPerSession)} стр · {formatDuration(avgMsPerSession)}
                </span>
              </div>
            )}
            {sessionsToFinish != null && (
              <div className="px-4 py-3 flex justify-between items-center">
                <span className="text-sm text-on-surface-variant">До конца</span>
                <span className="text-sm font-semibold text-on-surface">
                  ~{pluralizeSessions(sessionsToFinish)}
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Stats (finished only, with sessions) */}
      {book.status === 'finished' && completedSessions.length > 0 && (
        <section className="mb-6">
          <h2 className="font-headline text-base font-bold text-on-surface mb-3">Статистика чтения</h2>
          <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 divide-y divide-outline-variant/10">
            <div className="px-4 py-3 flex justify-between items-center">
              <span className="text-sm text-on-surface-variant">Время</span>
              <span className="text-sm font-semibold text-on-surface">{formatDuration(totalMs)}</span>
            </div>
            <div className="px-4 py-3 flex justify-between items-center">
              <span className="text-sm text-on-surface-variant">Страниц</span>
              <span className="text-sm font-semibold text-on-surface">{totalPages_}</span>
            </div>
            <div className="px-4 py-3 flex justify-between items-center">
              <span className="text-sm text-on-surface-variant">Сессий</span>
              <span className="text-sm font-semibold text-on-surface">{completedSessions.length}</span>
            </div>
          </div>
        </section>
      )}

      {/* Diary */}
      {diaryEntries.length > 0 && (
        <section className="mb-6">
          <h2 className="font-headline text-base font-bold text-on-surface mb-3">Дневник</h2>
          <div className="space-y-2">
            {diaryEntries.map((entry) => {
              const d = entry.session.startedAt
              const day = d.getDate()
              const month = MONTH_SHORT[d.getMonth()]
              const duration = entry.session.durationMs ? formatDuration(entry.session.durationMs) : null
              const startP = entry.details.startPage
              const endP = entry.details.endPage
              return (
                <div
                  key={entry.session.id}
                  className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="text-center shrink-0">
                        <p className="text-sm font-bold text-on-surface leading-none">{day}</p>
                        <p className="text-[11px] text-on-surface-variant leading-none mt-0.5">{month}</p>
                      </div>
                      <div>
                        {duration && (
                          <p className="text-sm font-semibold text-on-surface">{duration}</p>
                        )}
                        {endP != null ? (
                          <p className="text-xs text-on-surface-variant mt-0.5">{startP} → {endP} стр</p>
                        ) : (
                          <p className="text-xs text-on-surface-variant mt-0.5">с {startP} стр</p>
                        )}
                      </div>
                    </div>
                  </div>
                  {entry.details.comment && (
                    <p className="text-xs text-on-surface-variant/80 mt-2 italic leading-relaxed">{entry.details.comment}</p>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Edit form */}
      {showEdit && (
        <div className="fixed inset-0 z-[200] bg-surface/95 backdrop-blur-sm overflow-y-auto">
          <div className="pt-16 px-4 max-w-md mx-auto pb-24">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-headline text-xl font-bold text-on-surface">Редактировать</h2>
              <button
                onClick={() => setShowEdit(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-all"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Название</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Автор</label>
                <input
                  type="text"
                  value={editAuthor}
                  onChange={(e) => setEditAuthor(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Оценка (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={editRating}
                  onChange={(e) => setEditRating(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                  placeholder="—"
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Месяц</label>
                  <select
                    value={editMonth}
                    onChange={(e) => setEditMonth(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface focus:outline-none focus:border-primary/50"
                  >
                    <option value="">—</option>
                    {MONTH_NAMES.map((name, i) => (
                      <option key={i + 1} value={i + 1}>{name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Год</label>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                    placeholder={String(new Date().getFullYear())}
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Обложка (URL)</label>
                <input
                  type="url"
                  value={editCoverUrl}
                  onChange={(e) => setEditCoverUrl(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Заметка</label>
                <textarea
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50 resize-none"
                  placeholder="Впечатления, мысли..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="flex-1 py-3 rounded-xl border border-outline-variant/30 text-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}
