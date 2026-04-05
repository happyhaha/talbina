# Book Covers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Автоматически подтягивать обложки книг по названию через Open Library API.

**Architecture:** Новый инфраструктурный сервис делает запрос к Open Library, URL обложки сохраняется в поле `cover_url` таблицы `books`. Запрос асинхронный — не блокирует создание книги.

**Tech Stack:** Open Library API, Supabase/PostgreSQL, React

---

### Task 1: Миграция БД — добавить cover_url

**Files:**
- Modify: `supabase/schema.sql`
- Run SQL migration

- [ ] **Step 1: Добавить колонку**

```sql
ALTER TABLE books ADD COLUMN cover_url text;
```

Run: `docker compose exec supabase-db psql -U postgres -d talbina -c "ALTER TABLE books ADD COLUMN cover_url text;"`

- [ ] **Step 2: Обновить schema.sql**

Добавить `cover_url text` в CREATE TABLE books.

- [ ] **Step 3: Рестартнуть PostgREST**

Run: `docker compose restart supabase-rest`

- [ ] **Step 4: Commit**

```bash
git add supabase/schema.sql
git commit -m "Добавить cover_url в таблицу books"
```

---

### Task 2: Домен и репозиторий — поддержка coverUrl

**Files:**
- Modify: `src/domain/types/index.ts`
- Modify: `src/domain/entities/book.ts`
- Modify: `src/infrastructure/supabase/supabase-book-repository.ts`

- [ ] **Step 1: Добавить coverUrl в BookData**

В `src/domain/types/index.ts`, интерфейс BookData:
```typescript
coverUrl: string | null
```

- [ ] **Step 2: Обновить createBook**

В `src/domain/entities/book.ts`, функция createBook — добавить `coverUrl: null` в return.

- [ ] **Step 3: Обновить репозиторий**

В `src/infrastructure/supabase/supabase-book-repository.ts`:
- `toData`: добавить `coverUrl: row.cover_url ?? null`
- `toRow`: добавить `cover_url: data.coverUrl`

- [ ] **Step 4: Commit**

```bash
git add src/domain/types/index.ts src/domain/entities/book.ts src/infrastructure/supabase/supabase-book-repository.ts
git commit -m "Добавить coverUrl в домен и репозиторий"
```

---

### Task 3: Cover Fetcher — сервис получения обложек

**Files:**
- Create: `src/infrastructure/open-library/cover-fetcher.ts`

- [ ] **Step 1: Создать сервис**

```typescript
const SEARCH_URL = 'https://openlibrary.org/search.json'
const COVER_URL = 'https://covers.openlibrary.org/b/id'

export async function fetchCoverUrl(title: string): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 3000)
    
    const res = await fetch(
      `${SEARCH_URL}?q=${encodeURIComponent(title)}&limit=1&fields=cover_i`,
      { signal: controller.signal }
    )
    clearTimeout(timeout)
    
    if (!res.ok) return null
    const data = await res.json()
    const coverId = data.docs?.[0]?.cover_i
    if (!coverId) return null
    
    return `${COVER_URL}/${coverId}-M.jpg`
  } catch {
    return null
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/infrastructure/open-library/cover-fetcher.ts
git commit -m "Добавить сервис получения обложек"
```

---

### Task 4: Интеграция — подтягивать обложку при создании книги

**Files:**
- Modify: `src/presentation/hooks/use-books.ts`

- [ ] **Step 1: Импортировать и вызвать**

В `use-books.ts`:
```typescript
import { fetchCoverUrl } from '@/infrastructure/open-library/cover-fetcher'
```

В `createBook` callback, после `await createBookUseCase(...)`:
```typescript
// Фоновый запрос обложки — не блокирует UI
fetchCoverUrl(title).then(async (coverUrl) => {
  if (!coverUrl) return
  await bookRepo.updateCoverUrl(bookId, coverUrl)
  await refresh()
})
```

- [ ] **Step 2: Добавить updateCoverUrl в репозиторий**

В `BookRepository` interface и `SupabaseBookRepository`:
```typescript
async updateCoverUrl(bookId: string, coverUrl: string): Promise<void> {
  const { error } = await supabase.from('books').update({ cover_url: coverUrl }).eq('id', bookId)
  if (error) throw error
}
```

- [ ] **Step 3: Commit**

```bash
git add src/presentation/hooks/use-books.ts src/application/ports/book-repository.ts src/infrastructure/supabase/supabase-book-repository.ts
git commit -m "Подтягивать обложку при создании книги"
```

---

### Task 5: UI — показать обложку вместо заглушки

**Files:**
- Modify: `src/presentation/components/reading-start-form.tsx`
- Modify: `src/presentation/pages/activity-detail-page.tsx`

- [ ] **Step 1: Компонент обложки**

Везде где `<span className="material-symbols-outlined ...">auto_stories</span>` заменить на:

```tsx
{book.coverUrl ? (
  <img src={book.coverUrl} className="w-full h-full object-cover" alt={book.title} />
) : (
  <span className="material-symbols-outlined text-on-surface-variant/40 text-2xl">auto_stories</span>
)}
```

- [ ] **Step 2: Обновить reading-start-form.tsx**

Заменить заглушки в гриде книг.

- [ ] **Step 3: Обновить activity-detail-page.tsx**

Заменить заглушки в карточках книг (активные и прочитанные).

- [ ] **Step 4: Commit**

```bash
git add src/presentation/components/reading-start-form.tsx src/presentation/pages/activity-detail-page.tsx
git commit -m "Показать обложки книг в UI"
```
