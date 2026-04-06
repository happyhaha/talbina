# Reading Diary Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Talbina from an activity tracker into a reading diary — books become the center, activities get removed, onboarding teaches through action.

**Architecture:** Keep Clean Architecture (domain → application → infrastructure → presentation). Extend `BookData` with new fields (rating, readMonth/readYear, note). Add new `BookStatus = 'reading' | 'finished' | 'wishlist'` — пока только `reading` и `finished` используются, но статус `finished` теперь несёт доп. данные. New pages: ReadingPage (текущие книги), LibraryPage (прочитанные по месяцам), ProgressPage (статистика чтения), BookDetailPage (карточка книги). Онбординг полностью переписывается.

**Tech Stack:** React 18, TypeScript 5, Vite 5, Tailwind CSS 3 (MD3 tokens), Supabase (PostgreSQL 15 + PostgREST), Vitest

---

## File Structure

### Domain layer changes
- **Modify:** `src/domain/types/index.ts` — add `rating`, `readMonth`, `readYear`, `note` to `BookData`
- **Modify:** `src/domain/entities/book.ts` — add `createFinishedBook()` factory, add `updateBook()` function
- **Modify:** `src/domain/services/reading-stats-calculator.ts` — add `calculateBookStats()` for per-book insights

### Application layer changes
- **Modify:** `src/application/usecases/manage-book.ts` — add `createFinishedBookUseCase()`, `updateBookUseCase()`
- **Modify:** `src/application/ports/book-repository.ts` — add `update()` method

### Infrastructure layer changes
- **Modify:** `src/infrastructure/supabase/supabase-book-repository.ts` — add `update()`, handle new fields in mappers
- **Modify:** `supabase/schema-cloud.sql` — add columns to books table

### Presentation layer — new files
- **Create:** `src/presentation/pages/reading-page.tsx` — "Читаю" tab (главная)
- **Create:** `src/presentation/pages/library-page.tsx` — "Прочитано" tab (по месяцам)
- **Create:** `src/presentation/pages/progress-page.tsx` — "Прогресс" tab (статистика чтения)
- **Create:** `src/presentation/pages/book-detail-page.tsx` — карточка книги (для обоих статусов)
- **Create:** `src/presentation/pages/onboarding-flow-page.tsx` — новый онбординг (квиз-поток)

### Presentation layer — modify
- **Modify:** `src/presentation/router.tsx` — new routes, remove old ones
- **Modify:** `src/presentation/components/bottom-nav.tsx` — 4 tabs: Читаю, Прочитано, Прогресс, Профиль
- **Modify:** `src/presentation/hooks/use-books.ts` — add `createFinishedBook()`, `updateBook()`
- **Modify:** `src/presentation/pages/welcome-page.tsx` — new positioning text
- **Modify:** `src/presentation/pages/profile-page.tsx` — remove activity management, keep theme + logout

### Presentation layer — delete (after all new code works)
- **Delete:** `src/presentation/pages/home-page.tsx` (replaced by reading-page)
- **Delete:** `src/presentation/pages/onboarding-page.tsx` (replaced by onboarding-flow-page)
- **Delete:** `src/presentation/pages/stats-page.tsx` (replaced by progress-page)
- **Delete:** `src/presentation/pages/activity-detail-page.tsx` (replaced by book-detail-page)
- **Delete:** `src/presentation/components/timer-display.tsx` (timer moves into book-detail or reading-page)

### Tests
- **Modify:** `tests/domain/entities/book.test.ts` — tests for new factories
- **Create:** `tests/application/usecases/manage-book-extended.test.ts` — tests for new use cases

---

## Task 1: Extend BookData domain model

**Files:**
- Modify: `src/domain/types/index.ts:38-51`
- Modify: `src/domain/entities/book.ts`
- Test: `tests/domain/entities/book.test.ts`

- [ ] **Step 1: Write failing tests for createFinishedBook and updateBook**

```typescript
// Add to tests/domain/entities/book.test.ts

describe('createFinishedBook', () => {
  it('creates a book with status finished', () => {
    const book = createFinishedBook({
      userId: 'user-1',
      title: 'Мастер и Маргарита',
      author: 'Булгаков',
      rating: 9,
      readMonth: 3,
      readYear: 2025,
      note: 'Потрясающая книга',
    })

    expect(book.status).toBe('finished')
    expect(book.title).toBe('Мастер и Маргарита')
    expect(book.author).toBe('Булгаков')
    expect(book.rating).toBe(9)
    expect(book.readMonth).toBe(3)
    expect(book.readYear).toBe(2025)
    expect(book.note).toBe('Потрясающая книга')
    expect(book.finishedAt).toBeInstanceOf(Date)
  })

  it('requires title', () => {
    expect(() => createFinishedBook({
      userId: 'user-1',
      title: '',
      readMonth: 3,
      readYear: 2025,
    })).toThrow('Название книги не может быть пустым')
  })

  it('allows minimal fields — only title and month/year', () => {
    const book = createFinishedBook({
      userId: 'user-1',
      title: '1984',
      readMonth: 1,
      readYear: 2020,
    })

    expect(book.author).toBeNull()
    expect(book.rating).toBeNull()
    expect(book.note).toBeNull()
    expect(book.totalPages).toBeNull()
    expect(book.status).toBe('finished')
  })
})

describe('updateBook', () => {
  it('updates editable fields', () => {
    const book = createFinishedBook({
      userId: 'user-1',
      title: '1984',
      readMonth: 1,
      readYear: 2020,
    })

    const updated = updateBook(book, {
      author: 'Оруэлл',
      rating: 8,
      note: 'Классика',
      coverUrl: 'https://example.com/cover.jpg',
    })

    expect(updated.author).toBe('Оруэлл')
    expect(updated.rating).toBe(8)
    expect(updated.note).toBe('Классика')
    expect(updated.coverUrl).toBe('https://example.com/cover.jpg')
    expect(updated.title).toBe('1984') // unchanged
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/domain/entities/book.test.ts`
Expected: FAIL — `createFinishedBook` and `updateBook` not found

- [ ] **Step 3: Add new fields to BookData type**

```typescript
// src/domain/types/index.ts — replace BookData interface

export interface BookData {
  id: BookId
  userId: UserId
  title: string
  author: string | null
  totalPages: number | null
  initialPage: number
  coverUrl: string | null
  status: BookStatus
  rating: number | null
  readMonth: number | null
  readYear: number | null
  note: string | null
  createdAt: Date
  finishedAt: Date | null
}
```

- [ ] **Step 4: Fix createBook to include new fields with defaults**

```typescript
// src/domain/entities/book.ts — update createBook return and add new functions

import { BookData, UserId } from '@/domain/types'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  initialPage?: number
}

export function createBook(input: CreateBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  const initialPage = input.initialPage ?? 0
  const isAlreadyFinished = input.totalPages != null && initialPage >= input.totalPages

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    initialPage,
    coverUrl: null,
    status: isAlreadyFinished ? 'finished' : 'reading',
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    createdAt: new Date(),
    finishedAt: isAlreadyFinished ? new Date() : null,
  }
}

interface CreateFinishedBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  rating?: number
  readMonth: number
  readYear: number
  note?: string
  coverUrl?: string
}

export function createFinishedBook(input: CreateFinishedBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    initialPage: 0,
    coverUrl: input.coverUrl ?? null,
    status: 'finished',
    rating: input.rating ?? null,
    readMonth: input.readMonth,
    readYear: input.readYear,
    note: input.note?.trim() ?? null,
    createdAt: new Date(),
    finishedAt: new Date(),
  }
}

interface UpdateBookInput {
  title?: string
  author?: string
  rating?: number | null
  readMonth?: number
  readYear?: number
  note?: string | null
  coverUrl?: string | null
  totalPages?: number | null
}

export function updateBook(book: BookData, input: UpdateBookInput): BookData {
  return {
    ...book,
    title: input.title?.trim() ?? book.title,
    author: input.author !== undefined ? (input.author?.trim() ?? null) : book.author,
    rating: input.rating !== undefined ? input.rating : book.rating,
    readMonth: input.readMonth ?? book.readMonth,
    readYear: input.readYear ?? book.readYear,
    note: input.note !== undefined ? (input.note?.trim() ?? null) : book.note,
    coverUrl: input.coverUrl !== undefined ? input.coverUrl : book.coverUrl,
    totalPages: input.totalPages !== undefined ? input.totalPages : book.totalPages,
  }
}

export function finishBook(book: BookData): BookData {
  if (book.status === 'finished') {
    throw new Error('Книга уже прочитана')
  }

  return {
    ...book,
    status: 'finished',
    finishedAt: new Date(),
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/domain/entities/book.test.ts`
Expected: PASS

- [ ] **Step 6: Fix TypeScript compilation (all files referencing BookData)**

Run: `npx tsc --noEmit`
Expected: Errors in infrastructure mapper and other places missing new fields. Fix each:

In `src/infrastructure/supabase/supabase-book-repository.ts`, update `toData`:
```typescript
function toData(row: any): BookData {
  return {
    id: row.id, userId: row.user_id, title: row.title, author: row.author,
    totalPages: row.total_pages ?? null, initialPage: row.initial_page ?? 0,
    coverUrl: row.cover_url ?? null,
    status: row.status, 
    rating: row.rating ?? null,
    readMonth: row.read_month ?? null,
    readYear: row.read_year ?? null,
    note: row.note ?? null,
    createdAt: new Date(row.created_at),
    finishedAt: row.finished_at ? new Date(row.finished_at) : null,
  }
}

function toRow(data: BookData) {
  return {
    id: data.id, user_id: data.userId, title: data.title, author: data.author,
    total_pages: data.totalPages ?? null, initial_page: data.initialPage,
    cover_url: data.coverUrl ?? null,
    status: data.status,
    rating: data.rating ?? null,
    read_month: data.readMonth ?? null,
    read_year: data.readYear ?? null,
    note: data.note ?? null,
    created_at: data.createdAt.toISOString(),
    finished_at: data.finishedAt?.toISOString() ?? null,
  }
}
```

- [ ] **Step 7: Run full check**

Run: `npx tsc --noEmit && npx vitest run`
Expected: All pass (except known session.isExpired failure)

- [ ] **Step 8: Commit**

```bash
git add src/domain/types/index.ts src/domain/entities/book.ts src/infrastructure/supabase/supabase-book-repository.ts tests/domain/entities/book.test.ts
git commit -m "Расширить BookData: рейтинг, дата прочтения, заметка"
```

---

## Task 2: Application layer — new use cases

**Files:**
- Modify: `src/application/ports/book-repository.ts`
- Modify: `src/application/usecases/manage-book.ts`
- Modify: `src/infrastructure/supabase/supabase-book-repository.ts`
- Test: `tests/application/usecases/manage-book.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// Add to tests/application/usecases/manage-book.test.ts

describe('createFinishedBookUseCase', () => {
  it('creates a finished book and saves it', async () => {
    const repo = mockBookRepo()
    const book = await createFinishedBookUseCase(repo, {
      userId: 'user-1',
      title: 'Мастер и Маргарита',
      author: 'Булгаков',
      rating: 9,
      readMonth: 3,
      readYear: 2025,
    })

    expect(book.status).toBe('finished')
    expect(book.title).toBe('Мастер и Маргарита')
    expect(vi.mocked(repo.save)).toHaveBeenCalledOnce()
  })
})

describe('updateBookUseCase', () => {
  it('updates a book and saves it', async () => {
    const existing: BookData = {
      id: 'book-1', userId: 'user-1', title: '1984', author: null,
      totalPages: null, initialPage: 0, coverUrl: null, status: 'finished',
      rating: null, readMonth: 1, readYear: 2020, note: null,
      createdAt: new Date(), finishedAt: new Date(),
    }
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(existing)

    const updated = await updateBookUseCase(repo, 'book-1', { author: 'Оруэлл', rating: 8 })

    expect(updated.author).toBe('Оруэлл')
    expect(updated.rating).toBe(8)
    expect(vi.mocked(repo.save)).toHaveBeenCalledOnce()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/application/usecases/manage-book.test.ts`
Expected: FAIL

- [ ] **Step 3: Add update method to BookRepository port**

```typescript
// src/application/ports/book-repository.ts
import { BookData, BookId, UserId } from '@/domain/types'

export interface BookRepository {
  getAll(userId: UserId): Promise<BookData[]>
  getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]>
  getById(id: BookId): Promise<BookData | null>
  save(book: BookData): Promise<void>
  update(book: BookData): Promise<void>
  updateCoverUrl(bookId: BookId, coverUrl: string): Promise<void>
}
```

- [ ] **Step 4: Implement update in Supabase repository**

```typescript
// Add to SupabaseBookRepository class in supabase-book-repository.ts
async update(book: BookData): Promise<void> {
  const { error } = await supabase.from('books').update(toRow(book)).eq('id', book.id)
  if (error) throw error
}
```

- [ ] **Step 5: Add new use cases**

```typescript
// Add to src/application/usecases/manage-book.ts

import { createBook, createFinishedBook, finishBook, updateBook } from '@/domain/entities/book'

interface CreateFinishedBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  rating?: number
  readMonth: number
  readYear: number
  note?: string
  coverUrl?: string
}

export async function createFinishedBookUseCase(
  bookRepo: BookRepository,
  input: CreateFinishedBookInput
): Promise<BookData> {
  const book = createFinishedBook(input)
  await bookRepo.save(book)
  return book
}

interface UpdateBookInput {
  title?: string
  author?: string
  rating?: number | null
  readMonth?: number
  readYear?: number
  note?: string | null
  coverUrl?: string | null
  totalPages?: number | null
}

export async function updateBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
  input: UpdateBookInput
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) throw new Error('Книга не найдена')
  const updated = updateBook(book, input)
  await bookRepo.save(updated)
  return updated
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run tests/application/usecases/manage-book.test.ts`
Expected: PASS

- [ ] **Step 7: Full check**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/application/ports/book-repository.ts src/application/usecases/manage-book.ts src/infrastructure/supabase/supabase-book-repository.ts tests/application/usecases/manage-book.test.ts
git commit -m "Юзкейсы: создание прочитанной книги, обновление книги"
```

---

## Task 3: Database migration

**Files:**
- Modify: `supabase/schema-cloud.sql`

- [ ] **Step 1: Update schema-cloud.sql with new columns**

Add after books table definition:
```sql
-- New columns for reading diary
ALTER TABLE books ADD COLUMN IF NOT EXISTS rating INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_month INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_year INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS note TEXT;
```

- [ ] **Step 2: Tell user the SQL to run**

For Supabase Dashboard → SQL Editor:
```sql
ALTER TABLE books ADD COLUMN IF NOT EXISTS rating INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_month INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_year INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS note TEXT;
```

For local Docker:
```bash
docker exec talbina-supabase-db-1 psql -U postgres -d talbina -c "ALTER TABLE books ADD COLUMN IF NOT EXISTS rating INTEGER; ALTER TABLE books ADD COLUMN IF NOT EXISTS read_month INTEGER; ALTER TABLE books ADD COLUMN IF NOT EXISTS read_year INTEGER; ALTER TABLE books ADD COLUMN IF NOT EXISTS note TEXT;"
docker restart talbina-supabase-rest-1
```

- [ ] **Step 3: Commit**

```bash
git add supabase/schema-cloud.sql
git commit -m "Схема: рейтинг, месяц/год прочтения, заметка для книг"
```

---

## Task 4: Update useBooks hook

**Files:**
- Modify: `src/presentation/hooks/use-books.ts`

- [ ] **Step 1: Add createFinishedBook and updateBook to hook**

```typescript
// src/presentation/hooks/use-books.ts
import { useState, useEffect, useCallback } from 'react'
import { BookData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import {
  createBookUseCase,
  finishBookUseCase,
  createFinishedBookUseCase,
  updateBookUseCase,
} from '@/application/usecases/manage-book'

export function useBooks() {
  const { user } = useAuth()
  const { bookRepo } = useRepositories()
  const [books, setBooks] = useState<BookData[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    const data = await bookRepo.getAll(user.id)
    setBooks(data)
    setLoading(false)
  }, [user, bookRepo])

  useEffect(() => { refresh() }, [refresh])

  const createBook = useCallback(async (title: string, author?: string, totalPages?: number, initialPage?: number): Promise<string | undefined> => {
    if (!user) return
    const book = await createBookUseCase(bookRepo, { userId: user.id, title, author, totalPages, initialPage })
    await refresh()
    return book.id
  }, [user, bookRepo, refresh])

  const createFinishedBook = useCallback(async (input: {
    title: string; author?: string; rating?: number;
    readMonth: number; readYear: number; note?: string; coverUrl?: string;
  }): Promise<string | undefined> => {
    if (!user) return
    const book = await createFinishedBookUseCase(bookRepo, { userId: user.id, ...input })
    await refresh()
    return book.id
  }, [user, bookRepo, refresh])

  const updateBookFields = useCallback(async (bookId: string, input: {
    title?: string; author?: string; rating?: number | null;
    readMonth?: number; readYear?: number; note?: string | null;
    coverUrl?: string | null; totalPages?: number | null;
  }) => {
    await updateBookUseCase(bookRepo, bookId, input)
    await refresh()
  }, [bookRepo, refresh])

  const finishBook = useCallback(async (bookId: string) => {
    await finishBookUseCase(bookRepo, bookId)
    await refresh()
  }, [bookRepo, refresh])

  const activeBooks = books.filter((b) => b.status === 'reading')
  const finishedBooks = books.filter((b) => b.status === 'finished')

  return { books, activeBooks, finishedBooks, loading, createBook, createFinishedBook, updateBookFields, finishBook, refresh }
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/hooks/use-books.ts
git commit -m "useBooks: создание прочитанных, обновление книг"
```

---

## Task 5: Welcome page — new positioning

**Files:**
- Modify: `src/presentation/pages/welcome-page.tsx`

- [ ] **Step 1: Read current welcome page**

Read `src/presentation/pages/welcome-page.tsx` to see exact current markup.

- [ ] **Step 2: Update text and design**

Replace the taglines with reading diary positioning:
- Main heading: "Ваш читательский дневник"
- Subtext: "Ведите полку прочитанных книг, записывайте сессии чтения и наблюдайте за своим прогрессом."
- Icon: change from `spa` to `auto_stories`
- Button: "Начать" (keep)

- [ ] **Step 3: Verify visually**

Run: `npx vite --host` and check `/welcome` screen.

- [ ] **Step 4: Commit**

```bash
git add src/presentation/pages/welcome-page.tsx
git commit -m "Welcome: позиционирование читательского дневника"
```

---

## Task 6: Onboarding flow — teach through action

**Files:**
- Create: `src/presentation/pages/onboarding-flow-page.tsx`
- Modify: `src/presentation/router.tsx`

This is the largest UI task. The onboarding is a multi-step flow:
1. "С чего начнём?" — choose path (прочитанные / читаю сейчас)
2a. Path "прочитанные": quick-add form (title + author optional), add multiple, "Завершить"
2b. Path "читаю сейчас": quick-add form (title), add multiple, "Завершить"
3. List of added books. Hint: "Книге можно добавить дату, обложку, рейтинг. Давайте попробуем!" → opens random book card for editing
4. After editing one book → done, navigate to main page

- [ ] **Step 1: Create onboarding flow page**

```typescript
// src/presentation/pages/onboarding-flow-page.tsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { BookData } from '@/domain/types'

type OnboardingStep = 'choose' | 'add-finished' | 'add-reading' | 'book-list' | 'edit-book'

export function OnboardingFlowPage() {
  const navigate = useNavigate()
  const { createBook, createFinishedBook, updateBookFields, books, refresh } = useBooks()
  const [step, setStep] = useState<OnboardingStep>('choose')
  const [addedBookIds, setAddedBookIds] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [editingBookId, setEditingBookId] = useState<string | null>(null)

  // Edit form state
  const [editAuthor, setEditAuthor] = useState('')
  const [editRating, setEditRating] = useState<number | null>(null)
  const [editMonth, setEditMonth] = useState<number>(new Date().getMonth() + 1)
  const [editYear, setEditYear] = useState<number>(new Date().getFullYear())
  const [editNote, setEditNote] = useState('')
  const [editCoverUrl, setEditCoverUrl] = useState('')

  const addedBooks = books.filter((b) => addedBookIds.includes(b.id))
  const editingBook = editingBookId ? books.find((b) => b.id === editingBookId) : null

  async function handleAddFinished() {
    if (!title.trim()) return
    const now = new Date()
    const id = await createFinishedBook({
      title: title.trim(),
      author: author.trim() || undefined,
      readMonth: now.getMonth() + 1,
      readYear: now.getFullYear(),
    })
    if (id) setAddedBookIds((prev) => [...prev, id])
    setTitle('')
    setAuthor('')
  }

  async function handleAddReading() {
    if (!title.trim()) return
    const id = await createBook(title.trim())
    if (id) setAddedBookIds((prev) => [...prev, id])
    setTitle('')
  }

  function handleFinishAdding() {
    if (addedBookIds.length === 0) {
      navigate('/', { replace: true })
      return
    }
    setStep('book-list')
  }

  function handlePickRandomBook() {
    const unedited = addedBooks.filter((b) => !b.rating && !b.note)
    const pick = unedited.length > 0 ? unedited[Math.floor(Math.random() * unedited.length)] : addedBooks[0]
    if (!pick) return
    setEditingBookId(pick.id)
    setEditAuthor(pick.author ?? '')
    setEditRating(pick.rating)
    setEditMonth(pick.readMonth ?? new Date().getMonth() + 1)
    setEditYear(pick.readYear ?? new Date().getFullYear())
    setEditNote(pick.note ?? '')
    setEditCoverUrl(pick.coverUrl ?? '')
    setStep('edit-book')
  }

  async function handleSaveEdit() {
    if (!editingBookId) return
    await updateBookFields(editingBookId, {
      author: editAuthor || undefined,
      rating: editRating,
      readMonth: editMonth,
      readYear: editYear,
      note: editNote || null,
      coverUrl: editCoverUrl || null,
    })
    await refresh()
    navigate('/', { replace: true })
  }

  // Step: Choose path
  if (step === 'choose') {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 min-h-screen">
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">С чего начнём?</h2>
        <p className="text-on-surface-variant text-sm mb-8 text-center">Выберите что хотите сделать первым</p>
        <div className="w-full max-w-sm space-y-3">
          <button
            onClick={() => setStep('add-finished')}
            className="w-full p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-left active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">library_books</span>
              <div>
                <p className="font-semibold text-on-surface text-sm">Добавить прочитанные книги</p>
                <p className="text-xs text-on-surface-variant mt-0.5">Заполните свою полку</p>
              </div>
            </div>
          </button>
          <button
            onClick={() => setStep('add-reading')}
            className="w-full p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-left active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">auto_stories</span>
              <div>
                <p className="font-semibold text-on-surface text-sm">Начать читать</p>
                <p className="text-xs text-on-surface-variant mt-0.5">Добавьте книгу которую читаете</p>
              </div>
            </div>
          </button>
          <button
            onClick={() => navigate('/', { replace: true })}
            className="w-full p-3 text-center text-sm text-on-surface-variant"
          >
            Пропустить
          </button>
        </div>
      </main>
    )
  }

  // Step: Add finished books
  if (step === 'add-finished') {
    return (
      <main className="pt-12 px-4 max-w-md mx-auto pb-24 min-h-screen">
        <h2 className="font-headline text-xl font-bold text-on-surface mb-1">Какие книги вы прочитали?</h2>
        <p className="text-on-surface-variant text-sm mb-6">Добавляйте по одной. Детали заполним позже.</p>

        <div className="space-y-3 mb-6">
          <input
            type="text"
            placeholder="Название книги"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddFinished()}
            className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            autoFocus
          />
          <input
            type="text"
            placeholder="Автор (необязательно)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddFinished()}
            className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
          />
          <button
            onClick={handleAddFinished}
            disabled={!title.trim()}
            className="w-full p-3 bg-primary text-on-primary rounded-xl font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all"
          >
            Добавить
          </button>
        </div>

        {addedBooks.length > 0 && (
          <div className="mb-6 space-y-2">
            {addedBooks.map((book) => (
              <div key={book.id} className="flex items-center gap-3 p-3 bg-primary-container/10 rounded-xl">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-on-surface truncate">{book.title}</p>
                  {book.author && <p className="text-xs text-on-surface-variant">{book.author}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleFinishAdding}
          className="w-full p-3 border-2 border-primary/30 text-primary rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
        >
          {addedBookIds.length > 0 ? 'Готово' : 'Пропустить'}
        </button>
      </main>
    )
  }

  // Step: Add reading books
  if (step === 'add-reading') {
    return (
      <main className="pt-12 px-4 max-w-md mx-auto pb-24 min-h-screen">
        <h2 className="font-headline text-xl font-bold text-on-surface mb-1">Что вы сейчас читаете?</h2>
        <p className="text-on-surface-variant text-sm mb-6">Добавьте книги которые читаете прямо сейчас.</p>

        <div className="space-y-3 mb-6">
          <input
            type="text"
            placeholder="Название книги"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddReading()}
            className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            autoFocus
          />
          <button
            onClick={handleAddReading}
            disabled={!title.trim()}
            className="w-full p-3 bg-primary text-on-primary rounded-xl font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all"
          >
            Добавить
          </button>
        </div>

        {addedBooks.length > 0 && (
          <div className="mb-6 space-y-2">
            {addedBooks.map((book) => (
              <div key={book.id} className="flex items-center gap-3 p-3 bg-primary-container/10 rounded-xl">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                <p className="text-sm font-medium text-on-surface truncate">{book.title}</p>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleFinishAdding}
          className="w-full p-3 border-2 border-primary/30 text-primary rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
        >
          {addedBookIds.length > 0 ? 'Готово' : 'Пропустить'}
        </button>
      </main>
    )
  }

  // Step: Book list with hint
  if (step === 'book-list') {
    return (
      <main className="pt-12 px-4 max-w-md mx-auto pb-24 min-h-screen">
        <h2 className="font-headline text-xl font-bold text-on-surface mb-4">Ваши книги</h2>

        <div className="mb-6 space-y-2">
          {addedBooks.map((book) => (
            <div key={book.id} className="flex items-center gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
              <span className="material-symbols-outlined text-on-surface-variant text-base">book</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-on-surface truncate">{book.title}</p>
                {book.author && <p className="text-xs text-on-surface-variant">{book.author}</p>}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 bg-tertiary-container/20 rounded-xl mb-6">
          <p className="text-sm text-on-surface">
            Каждой книге можно добавить дату, обложку, рейтинг и заметку. Давайте попробуем?
          </p>
        </div>

        <button
          onClick={handlePickRandomBook}
          className="w-full p-3 bg-primary text-on-primary rounded-xl font-semibold text-sm active:scale-[0.98] transition-all mb-3"
        >
          Давайте попробуем
        </button>
        <button
          onClick={() => navigate('/', { replace: true })}
          className="w-full p-3 text-center text-sm text-on-surface-variant"
        >
          Позже
        </button>
      </main>
    )
  }

  // Step: Edit one book
  if (step === 'edit-book' && editingBook) {
    const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']
    return (
      <main className="pt-12 px-4 max-w-md mx-auto pb-24 min-h-screen">
        <h2 className="font-headline text-xl font-bold text-on-surface mb-1">{editingBook.title}</h2>
        <p className="text-on-surface-variant text-sm mb-6">Заполните детали</p>

        <div className="space-y-4">
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">Автор</label>
            <input
              type="text"
              value={editAuthor}
              onChange={(e) => setEditAuthor(e.target.value)}
              className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            />
          </div>

          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">Рейтинг (1-10)</label>
            <input
              type="number"
              min={1}
              max={10}
              value={editRating ?? ''}
              onChange={(e) => setEditRating(e.target.value ? Number(e.target.value) : null)}
              className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs text-on-surface-variant mb-1 block">Месяц</label>
              <select
                value={editMonth}
                onChange={(e) => setEditMonth(Number(e.target.value))}
                className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
              >
                {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div className="w-24">
              <label className="text-xs text-on-surface-variant mb-1 block">Год</label>
              <input
                type="number"
                value={editYear}
                onChange={(e) => setEditYear(Number(e.target.value))}
                className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">Обложка (URL)</label>
            <input
              type="url"
              value={editCoverUrl}
              onChange={(e) => setEditCoverUrl(e.target.value)}
              placeholder="https://..."
              className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            />
          </div>

          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">Заметка</label>
            <textarea
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              rows={3}
              placeholder="Ваши впечатления..."
              className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-on-surface text-sm resize-none"
            />
          </div>
        </div>

        <button
          onClick={handleSaveEdit}
          className="w-full mt-6 p-3 bg-primary text-on-primary rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
        >
          Сохранить
        </button>
      </main>
    )
  }

  return null
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/onboarding-flow-page.tsx
git commit -m "Онбординг: обучение через действие (квиз-поток)"
```

---

## Task 7: Bottom nav — 4 tabs

**Files:**
- Modify: `src/presentation/components/bottom-nav.tsx`

- [ ] **Step 1: Update tabs**

```typescript
// src/presentation/components/bottom-nav.tsx
import { useLocation, useNavigate } from 'react-router-dom'

export function BottomNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const items = [
    { path: '/', label: 'Читаю', icon: 'auto_stories' },
    { path: '/library', label: 'Прочитано', icon: 'library_books' },
    { path: '/progress', label: 'Прогресс', icon: 'trending_up' },
    { path: '/profile', label: 'Профиль', icon: 'person' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pb-safe h-16 bg-surface/80 backdrop-blur-md shadow-[0_-4px_24px_rgba(50,51,49,0.04)] rounded-t-xl">
      {items.map((item) => {
        const active = pathname === item.path || (item.path === '/library' && pathname.startsWith('/library'))
          || (item.path === '/progress' && pathname.startsWith('/progress'))
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path, { replace: true })}
            className={active
              ? 'flex flex-col items-center justify-center bg-primary-container/20 text-primary rounded-xl px-3 py-1 active:scale-90 transition-all duration-300'
              : 'flex flex-col items-center justify-center text-on-surface/50 px-3 py-1 active:scale-90 transition-all duration-300 hover:bg-surface-container-low'
            }
          >
            <span
              className="material-symbols-outlined"
              style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >{item.icon}</span>
            <span className="text-[10px] uppercase tracking-wider mt-0.5">{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/bottom-nav.tsx
git commit -m "Навигация: Читаю, Прочитано, Прогресс, Профиль"
```

---

## Task 8: Reading page (главная — "Читаю")

**Files:**
- Create: `src/presentation/pages/reading-page.tsx`

- [ ] **Step 1: Create the page**

This page shows current books with progress and a button to add a new book. Tapping a book navigates to its detail page.

```typescript
// src/presentation/pages/reading-page.tsx
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useState, useEffect } from 'react'
import { ReadingDetailsData } from '@/domain/types'
import { BookQuiz } from '@/presentation/components/book-quiz'

export function ReadingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { activeBooks, loading, createBook } = useBooks()
  const { sessionRepo } = useRepositories()
  const [allReadingDetails, setAllReadingDetails] = useState<ReadingDetailsData[]>([])
  const [showQuiz, setShowQuiz] = useState(false)

  useEffect(() => {
    if (!user) return
    sessionRepo.getReadingDetailsByDateRange(user.id, '2000-01-01', '2099-12-31').then(setAllReadingDetails)
  }, [user, sessionRepo, activeBooks])

  function getLastPage(bookId: string): number {
    const book = activeBooks.find((b) => b.id === bookId)
    const initial = book?.initialPage ?? 0
    const bookDetails = allReadingDetails.filter((d) => d.bookId === bookId)
    if (bookDetails.length === 0) return initial
    return Math.max(initial, ...bookDetails.map((d) => d.endPage ?? d.startPage))
  }

  if (showQuiz) {
    return (
      <main className="pt-20 px-4 max-w-md mx-auto pb-24">
        <BookQuiz
          onComplete={async (title, author, totalPages, currentPage) => {
            await createBook(title, author || undefined, totalPages || undefined, currentPage || undefined)
            setShowQuiz(false)
          }}
          onCancel={() => setShowQuiz(false)}
        />
      </main>
    )
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      <section className="mb-6">
        <h2 className="font-headline text-2xl font-bold text-on-surface leading-tight">Читаю</h2>
      </section>

      {loading ? (
        <p className="text-on-surface-variant text-sm">Загрузка...</p>
      ) : activeBooks.length === 0 ? (
        <div className="text-center py-12">
          <span className="material-symbols-outlined text-on-surface-variant/30 text-5xl mb-4 block">auto_stories</span>
          <p className="text-on-surface-variant text-sm mb-4">Пока нет книг</p>
          <button
            onClick={() => setShowQuiz(true)}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
          >
            Добавить книгу
          </button>
        </div>
      ) : (
        <section className="space-y-2 mb-6">
          {activeBooks.map((book) => {
            const lastPage = getLastPage(book.id)
            const progress = book.totalPages ? Math.round((lastPage / book.totalPages) * 100) : null
            return (
              <button
                key={book.id}
                onClick={() => navigate(`/book/${book.id}`)}
                className="w-full flex items-center gap-3 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/15 hover:bg-surface-container-low active:scale-[0.98] transition-all text-left"
              >
                {book.coverUrl ? (
                  <img src={book.coverUrl} alt="" className="w-10 h-14 rounded object-cover shrink-0" />
                ) : (
                  <div className="w-10 h-14 rounded bg-primary-container/20 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-primary text-lg">book</span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-on-surface text-sm truncate">{book.title}</p>
                  {book.author && <p className="text-xs text-on-surface-variant truncate">{book.author}</p>}
                  {progress !== null && (
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-1 bg-surface-container h-1.5 rounded-full overflow-hidden">
                        <div className="bg-primary h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="text-[10px] text-primary font-bold shrink-0">{lastPage}/{book.totalPages}</span>
                    </div>
                  )}
                </div>
                <span className="material-symbols-outlined text-on-surface-variant/30 text-lg">chevron_right</span>
              </button>
            )
          })}
          <button
            onClick={() => setShowQuiz(true)}
            className="w-full flex items-center gap-3 p-3.5 rounded-xl border-2 border-dashed border-outline-variant/30 hover:border-primary/30 transition-all"
          >
            <span className="material-symbols-outlined text-on-surface-variant text-lg">add</span>
            <span className="text-sm font-medium text-on-surface-variant">Добавить книгу</span>
          </button>
        </section>
      )}
    </main>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/reading-page.tsx
git commit -m "Страница Читаю: текущие книги с прогрессом"
```

---

## Task 9: Library page ("Прочитано" — по месяцам)

**Files:**
- Create: `src/presentation/pages/library-page.tsx`

- [ ] **Step 1: Create the page**

```typescript
// src/presentation/pages/library-page.tsx
import { useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { BookData } from '@/domain/types'
import { useState } from 'react'

const MONTH_NAMES = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']

interface MonthGroup {
  key: string
  label: string
  books: BookData[]
}

function groupByMonth(books: BookData[]): { grouped: MonthGroup[]; ungrouped: BookData[] } {
  const ungrouped: BookData[] = []
  const map = new Map<string, BookData[]>()

  for (const book of books) {
    if (book.readMonth && book.readYear) {
      const key = `${book.readYear}-${String(book.readMonth).padStart(2, '0')}`
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(book)
    } else {
      ungrouped.push(book)
    }
  }

  const grouped = [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, books]) => {
      const [year, month] = key.split('-').map(Number)
      return { key, label: `${MONTH_NAMES[month - 1]} ${year}`, books }
    })

  return { grouped, ungrouped }
}

export function LibraryPage() {
  const navigate = useNavigate()
  const { finishedBooks, loading, createFinishedBook } = useBooks()
  const [showAdd, setShowAdd] = useState(false)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')

  const { grouped, ungrouped } = groupByMonth(finishedBooks)

  async function handleAdd() {
    if (!title.trim()) return
    const now = new Date()
    await createFinishedBook({
      title: title.trim(),
      author: author.trim() || undefined,
      readMonth: now.getMonth() + 1,
      readYear: now.getFullYear(),
    })
    setTitle('')
    setAuthor('')
    setShowAdd(false)
  }

  function renderBook(book: BookData) {
    return (
      <button
        key={book.id}
        onClick={() => navigate(`/book/${book.id}`)}
        className="w-full flex items-center gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 active:scale-[0.98] transition-all text-left"
      >
        {book.coverUrl ? (
          <img src={book.coverUrl} alt="" className="w-10 h-14 rounded object-cover shrink-0" />
        ) : (
          <div className="w-10 h-14 rounded bg-primary-container/20 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-primary text-lg">book</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-on-surface text-sm truncate">{book.title}</p>
          {book.author && <p className="text-xs text-on-surface-variant truncate">{book.author}</p>}
        </div>
        {book.rating && (
          <span className="text-xs font-bold text-primary shrink-0">{book.rating}/10</span>
        )}
      </button>
    )
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      <section className="flex items-center justify-between mb-6">
        <h2 className="font-headline text-2xl font-bold text-on-surface leading-tight">Прочитано</h2>
        <button
          onClick={() => setShowAdd(true)}
          className="text-primary text-sm font-semibold"
        >
          Добавить
        </button>
      </section>

      {showAdd && (
        <section className="mb-6 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15 space-y-3">
          <input
            type="text"
            placeholder="Название"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full p-3 bg-surface-container rounded-xl border border-outline-variant/15 text-on-surface text-sm"
            autoFocus
          />
          <input
            type="text"
            placeholder="Автор (необязательно)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full p-3 bg-surface-container rounded-xl border border-outline-variant/15 text-on-surface text-sm"
          />
          <div className="flex gap-2">
            <button onClick={() => setShowAdd(false)} className="flex-1 p-2 text-sm text-on-surface-variant">Отмена</button>
            <button onClick={handleAdd} disabled={!title.trim()} className="flex-1 p-2 bg-primary text-on-primary rounded-xl text-sm font-semibold disabled:opacity-40">Добавить</button>
          </div>
        </section>
      )}

      {loading ? (
        <p className="text-on-surface-variant text-sm">Загрузка...</p>
      ) : finishedBooks.length === 0 ? (
        <div className="text-center py-12">
          <span className="material-symbols-outlined text-on-surface-variant/30 text-5xl mb-4 block">library_books</span>
          <p className="text-on-surface-variant text-sm">Пока пусто</p>
        </div>
      ) : (
        <>
          {grouped.map((group) => (
            <section key={group.key} className="mb-6">
              <h3 className="text-sm font-semibold text-on-surface-variant mb-2">{group.label}</h3>
              <div className="space-y-2">{group.books.map(renderBook)}</div>
            </section>
          ))}
          {ungrouped.length > 0 && (
            <section className="mb-6">
              <h3 className="text-sm font-semibold text-on-surface-variant mb-2">Без даты</h3>
              <div className="space-y-2">{ungrouped.map(renderBook)}</div>
            </section>
          )}
        </>
      )}
    </main>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/library-page.tsx
git commit -m "Страница Прочитано: книги по месяцам"
```

---

## Task 10: Book detail page (карточка книги)

**Files:**
- Create: `src/presentation/pages/book-detail-page.tsx`

- [ ] **Step 1: Create the page**

This page works for both statuses (reading / finished). Shows book info, editable fields, reading sessions (if any), insights (if reading).

```typescript
// src/presentation/pages/book-detail-page.tsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useBooks } from '@/presentation/hooks/use-books'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useTimer } from '@/presentation/hooks/use-timer'
import { ReadingDetailsData, SessionData } from '@/domain/types'
import { TimerDisplay } from '@/presentation/components/timer-display'
import { ReadingStopForm } from '@/presentation/components/reading-stop-form'

const MONTH_NAMES = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

export function BookDetailPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { books, updateBookFields, finishBook, refresh } = useBooks()
  const { sessionRepo } = useRepositories()
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()

  const [sessions, setSessions] = useState<(SessionData & { details?: ReadingDetailsData })[]>([])
  const [editing, setEditing] = useState(false)
  const [showTimer, setShowTimer] = useState(false)
  const [showStopForm, setShowStopForm] = useState(false)
  const [lastSessionMs, setLastSessionMs] = useState(0)
  const [lastSessionId, setLastSessionId] = useState<string | null>(null)

  // Edit state
  const [editTitle, setEditTitle] = useState('')
  const [editAuthor, setEditAuthor] = useState('')
  const [editRating, setEditRating] = useState<number | null>(null)
  const [editMonth, setEditMonth] = useState<number | null>(null)
  const [editYear, setEditYear] = useState<number | null>(null)
  const [editNote, setEditNote] = useState('')
  const [editCoverUrl, setEditCoverUrl] = useState('')

  const book = books.find((b) => b.id === bookId)

  useEffect(() => {
    if (!book) return
    setEditTitle(book.title)
    setEditAuthor(book.author ?? '')
    setEditRating(book.rating)
    setEditMonth(book.readMonth)
    setEditYear(book.readYear)
    setEditNote(book.note ?? '')
    setEditCoverUrl(book.coverUrl ?? '')
  }, [book?.id])

  useEffect(() => {
    if (!user || !bookId) return
    // Load sessions for this book
    sessionRepo.getReadingDetailsByDateRange(user.id, '2000-01-01', '2099-12-31').then(async (allDetails) => {
      const bookDetails = allDetails.filter((d) => d.bookId === bookId)
      const sessionData: (SessionData & { details?: ReadingDetailsData })[] = []
      for (const detail of bookDetails) {
        const session = await sessionRepo.getById(detail.sessionId)
        if (session) sessionData.push({ ...session, details: detail })
      }
      sessionData.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      setSessions(sessionData)
    })
  }, [user, bookId, sessionRepo, isRunning])

  if (!book) return <main className="pt-20 px-4"><p>Книга не найдена</p></main>

  // Computed
  const allDetails = sessions.map((s) => s.details).filter(Boolean) as ReadingDetailsData[]
  const lastPage = Math.max(book.initialPage, ...allDetails.map((d) => d.endPage ?? d.startPage), 0)
  const progress = book.totalPages ? Math.round((lastPage / book.totalPages) * 100) : null
  const totalTimeMs = sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const totalPages = allDetails.reduce((sum, d) => sum + ((d.endPage ?? d.startPage) - d.startPage), 0)
  const avgPagesPerSession = sessions.length > 0 ? Math.round(totalPages / sessions.length) : 0
  const pagesPerMin = totalTimeMs > 0 ? (totalPages / (totalTimeMs / 60000)).toFixed(1) : null
  const pagesRemaining = book.totalPages ? book.totalPages - lastPage : null
  const sessionsToFinish = avgPagesPerSession > 0 && pagesRemaining ? Math.ceil(pagesRemaining / avgPagesPerSession) : null

  async function handleSaveEdit() {
    if (!bookId) return
    await updateBookFields(bookId, {
      title: editTitle,
      author: editAuthor || undefined,
      rating: editRating,
      readMonth: editMonth ?? undefined,
      readYear: editYear ?? undefined,
      note: editNote || null,
      coverUrl: editCoverUrl || null,
    })
    setEditing(false)
  }

  // Timer flow
  if (showTimer && isRunning) {
    return (
      <TimerDisplay
        elapsedMs={elapsedMs}
        activityName={book.title}
        activityColor="#894e58"
        todayMs={0}
        isRunning={isRunning}
        onStart={() => {}}
        onStop={async () => {
          const sessionId = activeSession?.id ?? null
          const ms = elapsedMs
          await stop()
          if (ms < 30000 && sessionId) {
            await sessionRepo.delete(sessionId)
            setShowTimer(false)
            return
          }
          setLastSessionMs(ms)
          setLastSessionId(sessionId)
          setShowTimer(false)
          setShowStopForm(true)
        }}
        onBack={() => {}}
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
            lastPage={lastPage}
            totalPages={book.totalPages}
            onStop={async (endPage, comment) => {
              if (lastSessionId && bookId) {
                await sessionRepo.saveReadingDetails({
                  sessionId: lastSessionId,
                  bookId,
                  startPage: lastPage,
                  endPage,
                  comment,
                })
              }
            }}
            onFinishBook={async () => { if (bookId) await finishBook(bookId) }}
            onDismiss={() => {
              setShowStopForm(false)
              setLastSessionId(null)
              refresh()
            }}
          />
        </main>
      </div>
    )
  }

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      {/* Back button */}
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-primary text-sm mb-4">
        <span className="material-symbols-outlined text-lg">arrow_back</span>
        Назад
      </button>

      {/* Book header */}
      <section className="flex gap-4 mb-6">
        {book.coverUrl ? (
          <img src={book.coverUrl} alt="" className="w-20 h-28 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-20 h-28 rounded-lg bg-primary-container/20 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-primary text-3xl">book</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="font-headline text-xl font-bold text-on-surface leading-tight">{book.title}</h2>
          {book.author && <p className="text-sm text-on-surface-variant mt-0.5">{book.author}</p>}
          {book.rating && <p className="text-sm text-primary font-bold mt-1">{book.rating}/10</p>}
          {book.readMonth && book.readYear && (
            <p className="text-xs text-on-surface-variant mt-1">{MONTH_NAMES[book.readMonth - 1]} {book.readYear}</p>
          )}
        </div>
        <button onClick={() => setEditing(!editing)} className="self-start">
          <span className="material-symbols-outlined text-on-surface-variant text-lg">edit</span>
        </button>
      </section>

      {/* Progress bar (reading books) */}
      {book.status === 'reading' && progress !== null && (
        <section className="mb-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-on-surface-variant">{lastPage} из {book.totalPages} стр</span>
            <span className="text-xs font-bold text-primary">{progress}%</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
            <div className="bg-primary h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </section>
      )}

      {/* Read button (reading books) */}
      {book.status === 'reading' && !isRunning && (
        <button
          onClick={() => {
            // Need to find or create a reading activity to start timer
            // For now, start timer directly
            start(book.id, { bookId: book.id, startPage: lastPage })
            setShowTimer(true)
          }}
          className="w-full p-3 bg-primary text-on-primary rounded-xl font-semibold text-sm mb-6 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
        >
          <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>play_circle</span>
          Читать
        </button>
      )}

      {/* Note */}
      {book.note && (
        <section className="mb-6 p-4 bg-tertiary-container/10 rounded-xl">
          <p className="text-sm text-on-surface italic">{book.note}</p>
        </section>
      )}

      {/* Insights (reading books with sessions) */}
      {book.status === 'reading' && sessions.length > 0 && (
        <section className="mb-6 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <h3 className="text-sm font-semibold text-on-surface mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-base">auto_awesome</span>
            Наблюдения
          </h3>
          <div className="space-y-1.5 text-sm text-on-surface-variant">
            <p>Скорость: {pagesPerMin} стр/мин</p>
            <p>Среднее за сессию: {avgPagesPerSession} стр, {formatDuration(totalTimeMs / sessions.length)}</p>
            {sessionsToFinish && <p>До конца: ~{sessionsToFinish} {sessionsToFinish === 1 ? 'сессия' : sessionsToFinish < 5 ? 'сессии' : 'сессий'}</p>}
          </div>
        </section>
      )}

      {/* Stats (finished books with sessions) */}
      {book.status === 'finished' && sessions.length > 0 && (
        <section className="mb-6 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <h3 className="text-sm font-semibold text-on-surface mb-2">Статистика чтения</h3>
          <div className="space-y-1 text-sm text-on-surface-variant">
            <p>Всего: {formatDuration(totalTimeMs)}, {totalPages} стр, {sessions.length} сессий</p>
          </div>
        </section>
      )}

      {/* Sessions */}
      {sessions.length > 0 && (
        <section className="mb-6">
          <h3 className="text-sm font-semibold text-on-surface mb-3">Дневник</h3>
          <div className="space-y-2">
            {sessions.map((session) => (
              <div key={session.id} className="p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-on-surface-variant">
                    {new Date(session.startedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                  </span>
                  <span className="text-xs text-on-surface-variant">{formatDuration(session.durationMs ?? 0)}</span>
                </div>
                {session.details && (
                  <>
                    <p className="text-sm text-on-surface">
                      стр. {session.details.startPage} → {session.details.endPage ?? '?'}
                    </p>
                    {session.details.comment && (
                      <p className="text-xs text-on-surface-variant mt-1 italic">{session.details.comment}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Edit form */}
      {editing && (
        <section className="mb-6 p-4 bg-surface-container rounded-xl space-y-3">
          <h3 className="text-sm font-semibold text-on-surface">Редактировать</h3>
          <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Название" className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm" />
          <input type="text" value={editAuthor} onChange={(e) => setEditAuthor(e.target.value)} placeholder="Автор" className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm" />
          <input type="number" min={1} max={10} value={editRating ?? ''} onChange={(e) => setEditRating(e.target.value ? Number(e.target.value) : null)} placeholder="Рейтинг 1-10" className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm" />
          <div className="flex gap-3">
            <select value={editMonth ?? ''} onChange={(e) => setEditMonth(e.target.value ? Number(e.target.value) : null)} className="flex-1 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm">
              <option value="">Месяц</option>
              {MONTH_NAMES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
            <input type="number" value={editYear ?? ''} onChange={(e) => setEditYear(e.target.value ? Number(e.target.value) : null)} placeholder="Год" className="w-24 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm" />
          </div>
          <input type="url" value={editCoverUrl} onChange={(e) => setEditCoverUrl(e.target.value)} placeholder="URL обложки" className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm" />
          <textarea value={editNote} onChange={(e) => setEditNote(e.target.value)} rows={3} placeholder="Заметка..." className="w-full p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/15 text-sm resize-none" />
          <div className="flex gap-2">
            <button onClick={() => setEditing(false)} className="flex-1 p-2 text-sm text-on-surface-variant">Отмена</button>
            <button onClick={handleSaveEdit} className="flex-1 p-2 bg-primary text-on-primary rounded-xl text-sm font-semibold">Сохранить</button>
          </div>
        </section>
      )}
    </main>
  )
}
```

**Note:** The timer start requires an `activityId`, not a `bookId`. The implementer will need to find or auto-create the "Чтение" activity. This is addressed in Task 12 (router wiring), where the reading activity lookup is added.

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: May have issues with `start()` signature — fix in Task 12

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/book-detail-page.tsx
git commit -m "Карточка книги: дневник, инсайты, редактирование"
```

---

## Task 11: Progress page ("Прогресс")

**Files:**
- Create: `src/presentation/pages/progress-page.tsx`

- [ ] **Step 1: Create the page**

```typescript
// src/presentation/pages/progress-page.tsx
import { useState, useEffect } from 'react'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useBooks } from '@/presentation/hooks/use-books'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData, ReadingDetailsData, StreakResult } from '@/domain/types'

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours}ч ${remaining}м` : `${hours}ч`
}

function getWeekRange(): [string, string] {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)]
}

function getMonthRange(): [string, string] {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)
  return [from, to]
}

// Calendar heatmap helper
function getCalendarDays(sessions: SessionData[]): { date: string; hasActivity: boolean }[] {
  const today = new Date()
  const days: { date: string; hasActivity: boolean }[] = []
  const sessionDates = new Set(sessions.map((s) => s.date))

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    days.push({ date: dateStr, hasActivity: sessionDates.has(dateStr) })
  }
  return days
}

export function ProgressPage() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const { finishedBooks } = useBooks()

  const [weekMs, setWeekMs] = useState(0)
  const [monthMs, setMonthMs] = useState(0)
  const [weekPages, setWeekPages] = useState(0)
  const [monthPages, setMonthPages] = useState(0)
  const [monthBooksFinished, setMonthBooksFinished] = useState(0)
  const [streak, setStreak] = useState<StreakResult>({ activityId: null, currentStreak: 0, longestStreak: 0 })
  const [calendarSessions, setCalendarSessions] = useState<SessionData[]>([])

  useEffect(() => {
    if (!user) return
    const [weekFrom, weekTo] = getWeekRange()
    const [monthFrom, monthTo] = getMonthRange()
    const today = new Date().toISOString().slice(0, 10)

    // Week data
    sessionRepo.getByDateRange(user.id, weekFrom, weekTo).then((sessions) => {
      setWeekMs(calculateTotalTime(sessions))
    })

    // Week pages
    sessionRepo.getReadingDetailsByDateRange(user.id, weekFrom, weekTo).then((details) => {
      setWeekPages(details.reduce((sum, d) => sum + ((d.endPage ?? d.startPage) - d.startPage), 0))
    })

    // Month data
    sessionRepo.getByDateRange(user.id, monthFrom, monthTo).then((sessions) => {
      setMonthMs(calculateTotalTime(sessions))
    })

    // Month pages
    sessionRepo.getReadingDetailsByDateRange(user.id, monthFrom, monthTo).then((details) => {
      setMonthPages(details.reduce((sum, d) => sum + ((d.endPage ?? d.startPage) - d.startPage), 0))
    })

    // Month books finished
    const [mFrom, mTo] = getMonthRange()
    setMonthBooksFinished(
      finishedBooks.filter((b) => {
        if (!b.finishedAt) return false
        const d = b.finishedAt.toISOString().slice(0, 10)
        return d >= mFrom && d <= mTo
      }).length
    )

    // Streak
    sessionRepo.getByDateRange(user.id, '2000-01-01', today).then((allSessions) => {
      setStreak(calculateStreak(allSessions, today))
    })

    // Calendar (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29)
    sessionRepo.getByDateRange(user.id, thirtyDaysAgo.toISOString().slice(0, 10), today).then(setCalendarSessions)
  }, [user, sessionRepo, finishedBooks])

  const calendarDays = getCalendarDays(calendarSessions)
  const DAY_NAMES = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24">
      <section className="mb-6">
        <h2 className="font-headline text-2xl font-bold text-on-surface leading-tight">Прогресс</h2>
      </section>

      {/* Summary cards */}
      <section className="grid grid-cols-2 gap-3 mb-6">
        <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <p className="text-xs text-on-surface-variant">За неделю</p>
          <p className="text-lg font-bold text-on-surface">{formatDuration(weekMs)}</p>
          <p className="text-xs text-on-surface-variant">{weekPages} стр</p>
        </div>
        <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
          <p className="text-xs text-on-surface-variant">За месяц</p>
          <p className="text-lg font-bold text-on-surface">{formatDuration(monthMs)}</p>
          <p className="text-xs text-on-surface-variant">{monthPages} стр</p>
        </div>
        {monthBooksFinished > 0 && (
          <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
            <p className="text-xs text-on-surface-variant">Дочитано за месяц</p>
            <p className="text-lg font-bold text-on-surface">{monthBooksFinished}</p>
          </div>
        )}
        {streak.currentStreak > 0 && (
          <div className="p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/15">
            <p className="text-xs text-on-surface-variant">Подряд</p>
            <p className="text-lg font-bold text-on-surface">{streak.currentStreak} дн</p>
          </div>
        )}
      </section>

      {/* Calendar */}
      <section className="mb-6">
        <h3 className="text-sm font-semibold text-on-surface mb-3">Последние 30 дней</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((day) => {
            const isToday = day.date === new Date().toISOString().slice(0, 10)
            return (
              <div
                key={day.date}
                className={`aspect-square rounded-md flex items-center justify-center text-[10px] ${
                  day.hasActivity
                    ? 'bg-primary/80 text-on-primary'
                    : 'bg-surface-container text-on-surface-variant/50'
                } ${isToday ? 'ring-2 ring-primary' : ''}`}
              >
                {new Date(day.date + 'T00:00:00').getDate()}
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
```

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/progress-page.tsx
git commit -m "Страница Прогресс: время, страницы, streak, календарь"
```

---

## Task 12: Router — wire everything together

**Files:**
- Modify: `src/presentation/router.tsx`
- Modify: `src/presentation/pages/welcome-page.tsx` (navigation target)

- [ ] **Step 1: Update router**

```typescript
// src/presentation/router.tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'
import { LoginPage } from '@/presentation/pages/login-page'
import { RegisterPage } from '@/presentation/pages/register-page'
import { WelcomePage } from '@/presentation/pages/welcome-page'
import { ReadingPage } from '@/presentation/pages/reading-page'
import { LibraryPage } from '@/presentation/pages/library-page'
import { ProgressPage } from '@/presentation/pages/progress-page'
import { BookDetailPage } from '@/presentation/pages/book-detail-page'
import { ProfilePage } from '@/presentation/pages/profile-page'
import { OnboardingFlowPage } from '@/presentation/pages/onboarding-flow-page'
import { BottomNav } from '@/presentation/components/bottom-nav'
import { TopAppBar } from '@/presentation/components/top-app-bar'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === false) return <Navigate to="/welcome" replace />

  return (
    <>
      <TopAppBar />
      {children}
      <BottomNav />
    </>
  )
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading">Загрузка...</div>
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

function WelcomeRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === true) return <Navigate to="/" replace />

  return <>{children}</>
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/welcome" element={<WelcomeRoute><WelcomePage /></WelcomeRoute>} />
        <Route path="/onboarding" element={<ProtectedRoute><OnboardingFlowPage /></ProtectedRoute>} />
        <Route path="/" element={<ProtectedRoute><ReadingPage /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
        <Route path="/progress" element={<ProtectedRoute><ProgressPage /></ProtectedRoute>} />
        <Route path="/book/:bookId" element={<ProtectedRoute><BookDetailPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 2: Update welcome page to navigate to /onboarding**

In `welcome-page.tsx`, ensure the button navigates to `/onboarding` (it already does this via `markWelcomeSeen` + redirect logic).

- [ ] **Step 3: Update profile page — remove activity management**

Remove the "Мои занятия" and archive sections from profile page. Keep only theme toggle and logout.

- [ ] **Step 4: Full TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS (fix any remaining type issues)

- [ ] **Step 5: Full test run**

Run: `npx vitest run`
Expected: PASS (except known session.isExpired)

- [ ] **Step 6: Visual verification**

Run: `npx vite --host`
Walk through: Register → Welcome → Onboarding → Reading page → Add book → Book detail → Library → Progress → Profile

- [ ] **Step 7: Commit**

```bash
git add src/presentation/router.tsx src/presentation/pages/profile-page.tsx src/presentation/pages/welcome-page.tsx
git commit -m "Роутер: новые страницы, навигация читательского дневника"
```

---

## Task 13: Clean up old pages

**Files:**
- Delete: `src/presentation/pages/home-page.tsx`
- Delete: `src/presentation/pages/onboarding-page.tsx`
- Delete: `src/presentation/pages/stats-page.tsx`
- Delete: `src/presentation/pages/activity-detail-page.tsx`

- [ ] **Step 1: Verify no imports remain**

Run: `npx tsc --noEmit`
If any file still imports old pages, remove the import.

- [ ] **Step 2: Delete old files**

```bash
rm src/presentation/pages/home-page.tsx
rm src/presentation/pages/onboarding-page.tsx
rm src/presentation/pages/stats-page.tsx
rm src/presentation/pages/activity-detail-page.tsx
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add -u
git commit -m "Удалить старые страницы: home, onboarding, stats, activity-detail"
```

---

## Task 14: End-to-end verification

- [ ] **Step 1: Run all checks**

```bash
npx tsc --noEmit && npx vitest run
```

- [ ] **Step 2: Manual flow test**

Run `npx vite --host` and test:
1. Register new user → Welcome screen → Onboarding flow
2. Add 3 finished books → see list → edit one book
3. Navigate to "Прочитано" → verify month grouping
4. Add a reading book → start timer → stop → fill page/comment
5. Check book detail page — sessions, insights
6. Check "Прогресс" — time, pages, calendar
7. Check Profile — theme, logout

- [ ] **Step 3: Final commit if any fixes needed**
