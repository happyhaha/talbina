import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { BookData } from '@/domain/types'

type Step = 'choose' | 'add-finished' | 'add-reading' | 'book-list' | 'edit-book'

const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

export function OnboardingFlowPage() {
  const navigate = useNavigate()
  const { books, createBook, createFinishedBook, updateBookFields } = useBooks()

  const [step, setStep] = useState<Step>('choose')
  const [addedBookIds, setAddedBookIds] = useState<string[]>([])

  // Add finished form state
  const [finishedTitle, setFinishedTitle] = useState('')
  const [finishedAuthor, setFinishedAuthor] = useState('')

  // Add reading form state
  const [readingTitle, setReadingTitle] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit book state
  const [editBookId, setEditBookId] = useState<string | null>(null)
  const [editAuthor, setEditAuthor] = useState('')
  const [editRating, setEditRating] = useState('')
  const [editMonth, setEditMonth] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editCoverUrl, setEditCoverUrl] = useState('')
  const [editNote, setEditNote] = useState('')

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  const addedBooks = books.filter((b) => addedBookIds.includes(b.id))

  async function handleAddFinished() {
    if (!finishedTitle.trim() || saving) return
    setSaving(true)
    try {
      const id = await createFinishedBook({
        title: finishedTitle.trim(),
        author: finishedAuthor.trim() || undefined,
        readMonth: currentMonth,
        readYear: currentYear,
      })
      if (id) setAddedBookIds((prev) => [...prev, id])
      setFinishedTitle('')
      setFinishedAuthor('')
    } finally {
      setSaving(false)
    }
  }

  async function handleAddReading() {
    if (!readingTitle.trim() || saving) return
    setSaving(true)
    try {
      const id = await createBook(readingTitle.trim())
      if (id) setAddedBookIds((prev) => [...prev, id])
      setReadingTitle('')
    } finally {
      setSaving(false)
    }
  }

  function handleGoToBookList() {
    setStep('book-list')
  }

  function handleGoToEditBook() {
    const unedited = addedBooks[Math.floor(Math.random() * addedBooks.length)]
    if (!unedited) return
    setEditBookId(unedited.id)
    setEditAuthor(unedited.author ?? '')
    setEditRating(unedited.rating != null ? String(unedited.rating) : '')
    setEditMonth(unedited.readMonth != null ? String(unedited.readMonth) : '')
    setEditYear(unedited.readYear != null ? String(unedited.readYear) : '')
    setEditCoverUrl(unedited.coverUrl ?? '')
    setEditNote(unedited.note ?? '')
    setStep('edit-book')
  }

  async function handleSaveBook() {
    if (!editBookId || saving) return
    setSaving(true)
    try {
      await updateBookFields(editBookId, {
        author: editAuthor.trim() || undefined,
        rating: editRating ? Number(editRating) : null,
        readMonth: editMonth ? Number(editMonth) : undefined,
        readYear: editYear ? Number(editYear) : undefined,
        coverUrl: editCoverUrl.trim() || null,
        note: editNote.trim() || null,
      })
      navigate('/', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  if (step === 'choose') {
    return (
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        <header className="mb-10">
          <h1 className="text-3xl font-headline font-bold tracking-tight text-on-surface leading-tight">С чего начнём?</h1>
        </header>

        <div className="space-y-3">
          <button
            onClick={() => setStep('add-finished')}
            className="w-full flex items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
          >
            <span className="material-symbols-outlined text-primary text-2xl">library_books</span>
            <span className="font-semibold text-on-surface">Добавить прочитанные книги</span>
          </button>

          <button
            onClick={() => setStep('add-reading')}
            className="w-full flex items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
          >
            <span className="material-symbols-outlined text-primary text-2xl">auto_stories</span>
            <span className="font-semibold text-on-surface">Начать читать</span>
          </button>
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={() => navigate('/', { replace: true })}
            className="text-sm text-on-surface-variant hover:text-on-surface transition-colors"
          >
            Пропустить
          </button>
        </div>
      </main>
    )
  }

  if (step === 'add-finished') {
    return (
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        <header className="mb-8">
          <h1 className="text-2xl font-headline font-bold tracking-tight text-on-surface leading-tight">Какие книги вы прочитали?</h1>
          <p className="text-on-surface-variant mt-2 text-sm">Добавляйте по одной. Детали заполним позже.</p>
        </header>

        <div className="space-y-3 mb-6">
          <input
            autoFocus
            className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
            placeholder="Название книги"
            value={finishedTitle}
            onChange={(e) => setFinishedTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddFinished() }}
          />
          <input
            className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
            placeholder="Автор (необязательно)"
            value={finishedAuthor}
            onChange={(e) => setFinishedAuthor(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddFinished() }}
          />
          <button
            onClick={handleAddFinished}
            disabled={!finishedTitle.trim() || saving}
            className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-3 rounded-lg active:scale-[0.98] transition-all disabled:opacity-40"
          >
            {saving ? 'Добавляю...' : 'Добавить'}
          </button>
        </div>

        {addedBooks.length > 0 && (
          <div className="space-y-2 mb-8">
            {addedBooks.map((book) => (
              <div key={book.id} className="flex items-center gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
                <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-on-surface truncate">{book.title}</p>
                  {book.author && <p className="text-xs text-on-surface-variant truncate">{book.author}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleGoToBookList}
          className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-4 rounded-lg shadow-lg shadow-primary/20 active:scale-95 transition-all"
        >
          {addedBooks.length > 0 ? 'Готово' : 'Пропустить'}
        </button>
      </main>
    )
  }

  if (step === 'add-reading') {
    return (
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        <header className="mb-8">
          <h1 className="text-2xl font-headline font-bold tracking-tight text-on-surface leading-tight">Что вы сейчас читаете?</h1>
        </header>

        <div className="space-y-3 mb-6">
          <input
            autoFocus
            className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
            placeholder="Название книги"
            value={readingTitle}
            onChange={(e) => setReadingTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddReading() }}
          />
          <button
            onClick={handleAddReading}
            disabled={!readingTitle.trim() || saving}
            className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-3 rounded-lg active:scale-[0.98] transition-all disabled:opacity-40"
          >
            {saving ? 'Добавляю...' : 'Добавить'}
          </button>
        </div>

        {addedBooks.length > 0 && (
          <div className="space-y-2 mb-8">
            {addedBooks.map((book) => (
              <div key={book.id} className="flex items-center gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
                <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-on-surface truncate">{book.title}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleGoToBookList}
          className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-4 rounded-lg shadow-lg shadow-primary/20 active:scale-95 transition-all"
        >
          {addedBooks.length > 0 ? 'Готово' : 'Пропустить'}
        </button>
      </main>
    )
  }

  if (step === 'book-list') {
    return (
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        <header className="mb-8">
          <h1 className="text-2xl font-headline font-bold tracking-tight text-on-surface leading-tight">Ваши книги</h1>
        </header>

        {addedBooks.length > 0 && (
          <div className="space-y-2 mb-6">
            {addedBooks.map((book) => (
              <div key={book.id} className="flex items-center gap-3 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
                <span className="material-symbols-outlined text-on-surface-variant text-xl">book</span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-on-surface truncate">{book.title}</p>
                  {book.author && <p className="text-xs text-on-surface-variant truncate">{book.author}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="p-4 bg-tertiary-container/20 rounded-xl mb-8">
          <p className="text-sm text-on-surface">Каждой книге можно добавить дату, обложку, рейтинг и заметку. Давайте попробуем?</p>
        </div>

        {addedBooks.length > 0 && (
          <button
            onClick={handleGoToEditBook}
            className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-4 rounded-lg shadow-lg shadow-primary/20 active:scale-95 transition-all mb-4"
          >
            Давайте попробуем
          </button>
        )}

        <div className="text-center">
          <button
            onClick={() => navigate('/', { replace: true })}
            className="text-sm text-on-surface-variant hover:text-on-surface transition-colors"
          >
            Позже
          </button>
        </div>
      </main>
    )
  }

  if (step === 'edit-book') {
    const editBook: BookData | undefined = books.find((b) => b.id === editBookId)
    return (
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        <header className="mb-8">
          <h1 className="text-2xl font-headline font-bold tracking-tight text-on-surface leading-tight">{editBook?.title ?? 'Книга'}</h1>
          <p className="text-on-surface-variant mt-1 text-sm">Заполните детали</p>
        </header>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1">Автор</label>
            <input
              className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
              placeholder="Имя автора"
              value={editAuthor}
              onChange={(e) => setEditAuthor(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1">Рейтинг (1–10)</label>
            <input
              type="number"
              min={1}
              max={10}
              className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
              placeholder="Ваша оценка"
              value={editRating}
              onChange={(e) => setEditRating(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-on-surface-variant mb-1">Месяц</label>
              <select
                className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all text-on-surface"
                value={editMonth}
                onChange={(e) => setEditMonth(e.target.value)}
              >
                <option value="">—</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={i + 1} value={i + 1}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface-variant mb-1">Год</label>
              <input
                type="number"
                className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
                placeholder={String(currentYear)}
                value={editYear}
                onChange={(e) => setEditYear(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1">Обложка (URL)</label>
            <input
              className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface"
              placeholder="https://..."
              value={editCoverUrl}
              onChange={(e) => setEditCoverUrl(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1">Заметка</label>
            <textarea
              rows={3}
              className="w-full bg-surface-container-lowest border-none rounded-lg px-4 py-3 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface resize-none"
              placeholder="Впечатления, цитаты, мысли..."
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </div>
        </div>

        <button
          onClick={handleSaveBook}
          disabled={saving}
          className="w-full mt-8 bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-4 rounded-lg shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {saving ? 'Сохраняю...' : 'Сохранить'}
        </button>
      </main>
    )
  }

  return null
}
