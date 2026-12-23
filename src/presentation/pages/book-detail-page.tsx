import { useState, useEffect, useRef, FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useReadingTimer } from '@/presentation/providers/reading-timer-provider'
import { SessionData, ReadingDetailsData } from '@/domain/types'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'
import { SessionForm, SessionFormValues } from '@/presentation/components/session-form'
import { BookCompletionFlow } from '@/presentation/components/book-completion-flow'
import { useActivities } from '@/presentation/hooks/use-activities'
import { addReadingSession, editReadingSession, deleteReadingSession } from '@/application/usecases/manage-reading-session'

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

interface DiaryDateGroup {
  dateKey: string
  label: string
  entries: DiaryEntry[]
}

function groupEntriesByDate(entries: DiaryEntry[]): DiaryDateGroup[] {
  const map = new Map<string, DiaryEntry[]>()
  for (const entry of entries) {
    const d = entry.session.startedAt
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(entry)
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, entries]) => {
      const d = entries[0].session.startedAt
      const day = d.getDate()
      const month = MONTH_SHORT[d.getMonth()]
      const year = d.getFullYear()
      return { dateKey, label: `${day} ${month} ${year}`, entries }
    })
}

function completionDateFromSessionDate(dateStr: string): {
  readYear: number
  readMonth: number
  finishedAt: Date
} {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const [yearStr, monthStr] = dateStr.split('-')
  const readYear = Number(yearStr) || now.getFullYear()
  const readMonth = Number(monthStr) || now.getMonth() + 1
  const finishedAt = dateStr === today ? now : new Date(`${dateStr}T12:00:00.000Z`)
  return { readYear, readMonth, finishedAt }
}

interface CompletionPromptState {
  finalPage: number | null
  readMonth: number
  readYear: number
  finishedAt: Date
}

export function BookDetailPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { books, updateBookFields, finishBook, deleteBook, refresh } = useBooks()
  const { sessionRepo, localStore } = useRepositories()
  const { startReading, isRunning, showStopForm } = useReadingTimer()
  const { activeActivities } = useActivities()

  const book = books.find((b) => b.id === bookId)

  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([])
  const [showEdit, setShowEdit] = useState(false)
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set())
  const [sessionEditor, setSessionEditor] = useState<
    | { mode: 'add' }
    | { mode: 'edit'; entry: DiaryEntry }
    | null
  >(null)
  const [completionPrompt, setCompletionPrompt] = useState<CompletionPromptState | null>(null)
  const [diaryReloadKey, setDiaryReloadKey] = useState(0)
  const prevShowStopFormRef = useRef(showStopForm)

  const [saving, setSaving] = useState(false)

  // Edit form state
  const [editTitle, setEditTitle] = useState('')
  const [editAuthor, setEditAuthor] = useState('')
  const [editRating, setEditRating] = useState('')
  const [editMonth, setEditMonth] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editCoverUrl, setEditCoverUrl] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editTotalPages, setEditTotalPages] = useState('')

  useEffect(() => {
    if (prevShowStopFormRef.current && !showStopForm) {
      void refresh()
    }
    prevShowStopFormRef.current = showStopForm
  }, [showStopForm, refresh])

  useEffect(() => {
    if (!user || !bookId) return
    let active = true
    const loadDiary = () => {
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
        if (active) setDiaryEntries(valid)
      }).catch(() => {})
    }
    loadDiary()
    const unsubscribe = localStore.subscribe((store) => {
      if (store === 'sessions' || store === 'reading_details' || store === '*') {
        loadDiary()
      }
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [user, bookId, sessionRepo, localStore, isRunning, showStopForm, diaryReloadKey])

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
    setEditTotalPages(book.totalPages != null ? String(book.totalPages) : '')
    setShowEdit(true)
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault()
    if (!bookId || saving) return
    setSaving(true)
    try {
      await updateBookFields(bookId, {
        title: editTitle.trim() || undefined,
        author: editAuthor.trim() || undefined,
        rating: editRating ? Number(editRating) : null,
        readMonth: editMonth ? Number(editMonth) : undefined,
        readYear: editYear ? Number(editYear) : undefined,
        coverUrl: editCoverUrl.trim() || null,
        note: editNote.trim() || null,
        totalPages: editTotalPages ? Number(editTotalPages) : null,
      })
      setShowEdit(false)
    } finally {
      setSaving(false)
    }
  }

  function handleStartReading() {
    if (!bookId) return
    const startPage = getLastPage()
    startReading(bookId, startPage)
  }

  const readingActivityId =
    diaryEntries[0]?.session.activityId
    ?? activeActivities.find((a) => a.type === 'reading')?.id ?? null

  async function handleSessionSubmit(values: SessionFormValues) {
    if (!user || !bookId) return
    const durationMs = values.minutes * 60000
    if (sessionEditor?.mode === 'add') {
      if (!readingActivityId) return
      await addReadingSession(sessionRepo, {
        userId: user.id, activityId: readingActivityId, bookId,
        date: values.date, durationMs,
        startPage: values.startPage, endPage: values.endPage,
        comment: values.comment || null,
      })
    } else if (sessionEditor?.mode === 'edit') {
      await editReadingSession(sessionRepo, {
        sessionId: sessionEditor.entry.session.id, bookId,
        date: values.date, durationMs,
        startPage: values.startPage, endPage: values.endPage,
        comment: values.comment || null,
      })
    }
    setSessionEditor(null)
    setDiaryReloadKey((k) => k + 1)

    if (
      book &&
      book.status === 'reading' &&
      book.totalPages != null &&
      values.endPage >= book.totalPages
    ) {
      setCompletionPrompt({
        finalPage: values.endPage,
        ...completionDateFromSessionDate(values.date),
      })
    }
  }

  async function handleSessionDelete() {
    if (sessionEditor?.mode !== 'edit') return
    await deleteReadingSession(sessionRepo, sessionEditor.entry.session.id)
    setSessionEditor(null)
    setDiaryReloadKey((k) => k + 1)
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

      <PageHintBanner
        hintId="book-detail"
        icon="📝"
        title="Карточка книги"
        text="Прогресс, дневник сессий и заметки — всё в одном месте. «Читать» запускает таймер. Карандаш — редактировать, корзина — удалить."
      />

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
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={openEdit}
                className="w-8 h-8 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-base">edit</span>
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  if (confirm('Удалить книгу?')) {
                    setSaving(true)
                    try {
                      await deleteBook(book.id)
                      navigate(-1)
                    } finally {
                      setSaving(false)
                    }
                  }
                }}
                className="w-8 h-8 rounded-lg bg-surface-container-low flex items-center justify-center text-red-400 hover:bg-red-50 active:scale-95 transition-all disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-base">delete</span>
              </button>
            </div>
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

      {/* Read & finish buttons (reading only, not running) */}
      {book.status === 'reading' && !isRunning && (
        <section className="mb-6 space-y-2.5">
          <button
            onClick={handleStartReading}
            className="w-full py-3.5 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
            Читать
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date()
              setCompletionPrompt({
                finalPage: book.totalPages != null && lastPage >= book.totalPages ? lastPage : null,
                finishedAt: now,
                readMonth: now.getMonth() + 1,
                readYear: now.getFullYear(),
              })
            }}
            className="w-full py-3 rounded-xl border border-outline-variant/30 text-on-surface-variant text-sm font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-lg">check_circle</span>
            Завершить книгу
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
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-headline text-base font-bold text-on-surface">Дневник</h2>
          <button
            onClick={() => setSessionEditor({ mode: 'add' })}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-container/20 text-primary text-xs font-semibold active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            Добавить чтение
          </button>
        </div>
        {diaryEntries.length > 0 && (
          <div className="space-y-3">
            {groupEntriesByDate(diaryEntries).map((group) => {
              const dayPages = group.entries.reduce((sum, e) => {
                const s = e.details.startPage
                const end = e.details.endPage ?? s
                return sum + (end - s)
              }, 0)
              const isMultiple = group.entries.length > 1
              const isExpanded = expandedDates.has(group.dateKey)

              function toggleExpand() {
                setExpandedDates((prev) => {
                  const next = new Set(prev)
                  if (next.has(group.dateKey)) next.delete(group.dateKey)
                  else next.add(group.dateKey)
                  return next
                })
              }

              return (
                <div key={group.dateKey} className="bg-surface-container-lowest rounded-xl border border-outline-variant/15 overflow-hidden">
                  {/* Date header */}
                  <button
                    onClick={isMultiple ? toggleExpand : undefined}
                    className={`w-full px-4 py-3 flex items-center justify-between ${isMultiple ? 'cursor-pointer active:bg-surface-container-low transition-colors' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-on-surface">{group.label}</p>
                      {isMultiple && (
                        <span className="text-[11px] text-on-surface-variant bg-surface-container-low px-1.5 py-0.5 rounded">
                          {group.entries.length} сессий
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-bold text-primary">+{dayPages} стр</span>
                  </button>

                  {/* Sessions — show if single or expanded */}
                  {(!isMultiple || isExpanded) && (
                    <div className="border-t border-outline-variant/10">
                      {group.entries.map((entry) => {
                        const duration = entry.session.durationMs ? formatDuration(entry.session.durationMs) : null
                        const startP = entry.details.startPage
                        const endP = entry.details.endPage
                        const sessionPages = endP != null ? endP - startP : 0
                        const isActive = entry.session.stoppedAt === null
                        const rowContent = (
                          <>
                            <div className="flex items-center justify-between">
                              <div>
                                {duration && (
                                  <p className="text-sm text-on-surface">{duration}</p>
                                )}
                                {endP != null ? (
                                  <p className="text-xs text-on-surface-variant mt-0.5">стр. {startP} → {endP}</p>
                                ) : (
                                  <p className="text-xs text-on-surface-variant mt-0.5">с {startP} стр</p>
                                )}
                              </div>
                              {sessionPages > 0 && (
                                <span className="text-xs font-medium text-primary">+{sessionPages}</span>
                              )}
                            </div>
                            {entry.details.comment && (
                              <p className="text-xs text-on-surface-variant/80 mt-1.5 italic leading-relaxed">{entry.details.comment}</p>
                            )}
                          </>
                        )
                        if (isActive) {
                          return (
                            <div
                              key={entry.session.id}
                              className="px-4 py-2.5 border-b border-outline-variant/5 last:border-b-0"
                            >
                              {rowContent}
                            </div>
                          )
                        }
                        return (
                          <button
                            type="button"
                            key={entry.session.id}
                            onClick={() => setSessionEditor({ mode: 'edit', entry })}
                            className="w-full text-left px-4 py-2.5 border-b border-outline-variant/5 last:border-b-0 active:bg-surface-container-low transition-colors"
                          >
                            {rowContent}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* Expand hint */}
                  {isMultiple && !isExpanded && (
                    <button
                      onClick={toggleExpand}
                      className="w-full py-2 border-t border-outline-variant/10 text-xs text-primary font-medium"
                    >
                      Показать сессии
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Edit form */}
      {showEdit && (
        <div className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm overflow-y-auto">
          <div className="pt-16 px-4 max-w-md mx-auto pb-24">
           <div className="bg-surface rounded-2xl p-5 shadow-xl">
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
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Автор</label>
                <input
                  type="text"
                  value={editAuthor}
                  onChange={(e) => setEditAuthor(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                />
              </div>

              {/* Кол-во страниц — только для читаемых */}
              {book.status === 'reading' && (
                <div>
                  <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Страниц в книге</label>
                  <input
                    type="number"
                    min={lastPage > 0 ? lastPage : 1}
                    value={editTotalPages}
                    onChange={(e) => setEditTotalPages(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                    placeholder="—"
                  />
                  {lastPage > 0 && (
                    <p className="text-[11px] text-on-surface-variant mt-1">Минимум {lastPage} (текущая страница)</p>
                  )}
                </div>
              )}

              {/* Рейтинг и дата — только для прочитанных */}
              {book.status === 'finished' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Оценка (1–10)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={editRating}
                      onChange={(e) => setEditRating(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                      placeholder="—"
                    />
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Месяц</label>
                      <select
                        value={editMonth}
                        onChange={(e) => setEditMonth(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface focus:outline-none focus:border-primary/50"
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
                        className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                        placeholder={String(new Date().getFullYear())}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Обложка (URL)</label>
                <input
                  type="url"
                  value={editCoverUrl}
                  onChange={(e) => setEditCoverUrl(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-1.5 block">Заметка</label>
                <textarea
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-base text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary/50 resize-none"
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
                  disabled={saving}
                  className="flex-1 py-3 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {saving ? 'Сохраняю...' : 'Сохранить'}
                </button>
              </div>
            </form>
           </div>
          </div>
        </div>
      )}

      {/* Session form */}
      {sessionEditor && book && (
        <div className="fixed inset-0 z-[100] bg-surface overflow-y-auto overscroll-contain">
          <div className="pt-12 px-4 max-w-md mx-auto pb-32">
            <SessionForm
              mode={sessionEditor.mode}
              bookTitle={book.title}
              totalPages={book.totalPages}
              initial={
                sessionEditor.mode === 'edit'
                  ? {
                      date: sessionEditor.entry.session.date,
                      minutes: sessionEditor.entry.session.durationMs
                        ? Math.round(sessionEditor.entry.session.durationMs / 60000)
                        : undefined,
                      startPage: sessionEditor.entry.details.startPage,
                      endPage: sessionEditor.entry.details.endPage ?? undefined,
                      comment: sessionEditor.entry.details.comment ?? undefined,
                    }
                  : { startPage: getLastPage() }
              }
              onSubmit={handleSessionSubmit}
              onDelete={sessionEditor.mode === 'edit' ? handleSessionDelete : undefined}
              onCancel={() => setSessionEditor(null)}
            />
          </div>
        </div>
      )}

      {/* Book completion flow */}
      {completionPrompt && book && (
        <div className="fixed inset-0 z-[100] bg-surface overflow-y-auto overscroll-contain">
          <div className="pt-12 px-4 max-w-md mx-auto pb-32">
            <BookCompletionFlow
              bookTitle={book.title}
              totalPages={book.totalPages}
              finalPage={completionPrompt.finalPage}
              initialMonth={completionPrompt.readMonth}
              initialYear={completionPrompt.readYear}
              onFinishBook={() =>
                finishBook(book.id, {
                  finishedAt: completionPrompt.finishedAt,
                  readMonth: completionPrompt.readMonth,
                  readYear: completionPrompt.readYear,
                })
              }
              onRateBook={(rating, readMonth, readYear) =>
                updateBookFields(book.id, { rating, readMonth, readYear })
              }
              onDismiss={async () => {
                await refresh()
                setCompletionPrompt(null)
              }}
            />
          </div>
        </div>
      )}
    </main>
  )
}
