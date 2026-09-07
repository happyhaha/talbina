# Редактируемые читательские сессии — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сделать длительность и содержимое читательской сессии редактируемыми — при стопе, вручную задним числом, и в правке прошлой записи; завершение книги превратить в явный выбор.

**Architecture:** Сессия = редактируемая запись (`дата, минуты, страницы, комментарий`). Домен получает `createManualSession` и `updateSession`. Новый usecase `manage-reading-session` (add/edit/delete) поверх существующих repo-методов (`save` = upsert, `delete`). UI: общая форма `SessionForm` для добавления и правки на странице книги; `ReadingStopForm` дорабатывается на месте (поле минут, экран «Дочитала?»).

**Tech Stack:** React 18, TypeScript 5 (strict), Vitest, Clean Architecture (domain / application / infrastructure / presentation).

**Spec:** `docs/superpowers/specs/2026-09-07-editable-reading-sessions-design.md`

## Global Constraints

- TypeScript strict. `npx tsc --noEmit` должен быть чистым после каждой задачи.
- Тесты пишутся для domain и application. UI-тестов в проекте нет — для UI-задач проверка = `npx tsc --noEmit` + `npx vitest run` (ничего не сломано) + ручной проход flow.
- `npx vitest run` — один известный упавший тест `session.isExpired` (дата устарела). Не трогать, не считать регрессией.
- Интерфейсы портов (`SessionRepository`, `BookRepository`) не менять.
- Язык интерфейса — русский. Тексты ошибок — как в существующих сущностях (`Книга уже прочитана`, `Сессия не найдена`).
- Коммиты — одно предложение на русском, без Co-Authored-By. Коммитить после каждой задачи.

---

## Файловая структура

| Файл | Ответственность | Действие |
|---|---|---|
| `src/domain/entities/session.ts` | фабрики/переходы сессии | + `createManualSession`, `updateSession` |
| `src/domain/entities/book.ts` | фабрики/переходы книги | ~ `finishBook`, `createBook` проставляют `readMonth`/`readYear` |
| `src/application/usecases/manage-reading-session.ts` | добавить / править / удалить читательскую сессию | создать |
| `src/presentation/components/session-form.tsx` | форма сессии (режимы `add` / `edit`) | создать |
| `src/presentation/components/reading-stop-form.tsx` | форма после стопа таймера | ~ поле минут, предупреждение, экран «Дочитала?» |
| `src/presentation/providers/reading-timer-provider.tsx` | склейка таймера и форм | ~ прокидывает минуты, зовёт `editReadingSession` |
| `src/presentation/pages/book-detail-page.tsx` | карточка книги + дневник | ~ кнопка «+», клик по записи, перезагрузка дневника |
| `tests/domain/entities/session.test.ts` | тесты сессии | + блоки на новые функции |
| `tests/domain/entities/book.test.ts` | тесты книги | + проверки `readMonth`/`readYear` |
| `tests/application/usecases/manage-reading-session.test.ts` | тесты usecase | создать |

---

## Task 1: Домен — `createManualSession` и `updateSession`

**Files:**
- Modify: `src/domain/entities/session.ts`
- Test: `tests/domain/entities/session.test.ts`

**Interfaces:**
- Consumes: `SessionData`, `UserId`, `ActivityId` из `@/domain/types`
- Produces:
  ```typescript
  createManualSession(input: {
    userId: UserId; activityId: ActivityId; date: string; durationMs: number
  }): SessionData
  updateSession(session: SessionData, patch: {
    date?: string; durationMs?: number
  }): SessionData
  ```

- [ ] **Step 1: Написать падающие тесты**

В `tests/domain/entities/session.test.ts` добавить импорт: заменить строку импорта на
```typescript
import { createSession, stopSession, getElapsedMs, isExpired, pauseSession, resumeSession, createManualSession, updateSession } from '@/domain/entities/session'
```

Добавить блоки внутри `describe('Session', ...)`:
```typescript
  describe('createManualSession', () => {
    it('creates a stopped session from date + duration', () => {
      const s = createManualSession({ userId: 'user-1', activityId: 'act-1', date: '2026-09-06', durationMs: 40 * 60000 })
      expect(s.date).toBe('2026-09-06')
      expect(s.startedAt).toEqual(new Date('2026-09-06T12:00:00.000Z'))
      expect(s.stoppedAt).toEqual(new Date('2026-09-06T12:40:00.000Z'))
      expect(s.durationMs).toBe(40 * 60000)
      expect(s.pausedAt).toBeNull()
      expect(s.totalPausedMs).toBe(0)
      expect(s.id).toBeDefined()
    })

    it('rejects non-positive duration', () => {
      expect(() => createManualSession({ userId: 'u', activityId: 'a', date: '2026-09-06', durationMs: 0 }))
        .toThrow('Длительность должна быть больше нуля')
    })

    it('rejects malformed date', () => {
      expect(() => createManualSession({ userId: 'u', activityId: 'a', date: 'не дата', durationMs: 1000 }))
        .toThrow('Некорректная дата')
    })
  })

  describe('updateSession', () => {
    it('changes only duration, keeps real startedAt', () => {
      const base = createSession({ userId: 'user-1', activityId: 'act-1' }) // startedAt 2026-04-05T10:00:00Z
      const stopped = stopSession(base)
      const updated = updateSession(stopped, { durationMs: 40 * 60000 })
      expect(updated.startedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
      expect(updated.durationMs).toBe(40 * 60000)
      expect(updated.stoppedAt).toEqual(new Date('2026-04-05T10:40:00.000Z'))
      expect(updated.date).toBe('2026-04-05')
    })

    it('rebuilds startedAt from noon when date changes', () => {
      const base = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(base)
      const updated = updateSession(stopped, { date: '2026-08-20', durationMs: 25 * 60000 })
      expect(updated.date).toBe('2026-08-20')
      expect(updated.startedAt).toEqual(new Date('2026-08-20T12:00:00.000Z'))
      expect(updated.stoppedAt).toEqual(new Date('2026-08-20T12:25:00.000Z'))
    })

    it('rejects non-positive duration', () => {
      const stopped = stopSession(createSession({ userId: 'u', activityId: 'a' }))
      expect(() => updateSession(stopped, { durationMs: -5 })).toThrow('Длительность должна быть больше нуля')
    })
  })
```

- [ ] **Step 2: Прогнать — убедиться что падают**

Run: `npx vitest run tests/domain/entities/session.test.ts`
Expected: FAIL — `createManualSession is not a function` / `updateSession is not a function`.

- [ ] **Step 3: Реализовать в `src/domain/entities/session.ts`**

Добавить в конец файла:
```typescript
interface ManualSessionInput {
  userId: UserId
  activityId: ActivityId
  date: string // 'YYYY-MM-DD'
  durationMs: number
}

export function createManualSession(input: ManualSessionInput): SessionData {
  if (input.durationMs <= 0) {
    throw new Error('Длительность должна быть больше нуля')
  }
  const startedAt = new Date(`${input.date}T12:00:00.000Z`)
  if (Number.isNaN(startedAt.getTime())) {
    throw new Error('Некорректная дата')
  }
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    activityId: input.activityId,
    startedAt,
    stoppedAt: new Date(startedAt.getTime() + input.durationMs),
    durationMs: input.durationMs,
    pausedAt: null,
    totalPausedMs: 0,
    date: input.date,
    updatedAt: new Date(),
  }
}

interface UpdateSessionPatch {
  date?: string
  durationMs?: number
}

export function updateSession(session: SessionData, patch: UpdateSessionPatch): SessionData {
  const durationMs = patch.durationMs ?? session.durationMs ?? 0
  if (durationMs <= 0) {
    throw new Error('Длительность должна быть больше нуля')
  }

  let startedAt = session.startedAt
  let date = session.date
  if (patch.date !== undefined && patch.date !== session.date) {
    startedAt = new Date(`${patch.date}T12:00:00.000Z`)
    if (Number.isNaN(startedAt.getTime())) {
      throw new Error('Некорректная дата')
    }
    date = patch.date
  }

  return {
    ...session,
    startedAt,
    stoppedAt: new Date(startedAt.getTime() + durationMs),
    durationMs,
    pausedAt: null,
    totalPausedMs: 0,
    date,
    updatedAt: new Date(),
  }
}
```

- [ ] **Step 4: Прогнать тесты**

Run: `npx vitest run tests/domain/entities/session.test.ts`
Expected: PASS (все новые + старые).

- [ ] **Step 5: tsc**

Run: `npx tsc --noEmit`
Expected: чисто.

- [ ] **Step 6: Коммит**

```bash
git add src/domain/entities/session.ts tests/domain/entities/session.test.ts
git commit -m "Домен: createManualSession и updateSession для ручных и правимых сессий"
```

---

## Task 2: Домен — `finishBook` и `createBook` проставляют месяц/год

**Files:**
- Modify: `src/domain/entities/book.ts:34-60` (`createBook`), `src/domain/entities/book.ts:103-116` (`finishBook`)
- Test: `tests/domain/entities/book.test.ts`

**Interfaces:**
- Produces: сигнатуры не меняются. Поведение: завершённая книга всегда имеет `readMonth`/`readYear`.

- [ ] **Step 1: Падающие тесты**

В `tests/domain/entities/book.test.ts` добавить внутри `describe('Book', ...)`:
```typescript
  describe('finishBook sets read month/year', () => {
    it('fills readMonth/readYear with current when missing', () => {
      // системное время в beforeEach: 2026-04-05
      const book = createBook({ userId: 'user-1', title: 'Обломов', totalPages: 500 })
      const finished = finishBook(book)
      expect(finished.status).toBe('finished')
      expect(finished.readMonth).toBe(4)
      expect(finished.readYear).toBe(2026)
    })

    it('keeps existing readMonth/readYear if already set', () => {
      const book = { ...createBook({ userId: 'user-1', title: 'Обломов', totalPages: 500 }), readMonth: 1, readYear: 2025 }
      const finished = finishBook(book)
      expect(finished.readMonth).toBe(1)
      expect(finished.readYear).toBe(2025)
    })
  })

  describe('createBook already-finished path', () => {
    it('sets readMonth/readYear when created already finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Тонкая книга', totalPages: 100, initialPage: 100 })
      expect(book.status).toBe('finished')
      expect(book.readMonth).toBe(4)
      expect(book.readYear).toBe(2026)
    })
  })
```

- [ ] **Step 2: Прогнать — падают**

Run: `npx vitest run tests/domain/entities/book.test.ts`
Expected: FAIL — `readMonth` равен `null`.

- [ ] **Step 3: Реализация**

В `src/domain/entities/book.ts`, `createBook` — заменить строки `rating`/`readMonth`/`readYear` в возвращаемом объекте:
```typescript
    rating: null,
    readMonth: isAlreadyFinished ? now.getMonth() + 1 : null,
    readYear: isAlreadyFinished ? now.getFullYear() : null,
    note: null,
```

`finishBook` — заменить возвращаемый объект:
```typescript
  return {
    ...book,
    status: 'finished',
    finishedAt: now,
    readMonth: book.readMonth ?? now.getMonth() + 1,
    readYear: book.readYear ?? now.getFullYear(),
    updatedAt: now,
  }
```

- [ ] **Step 4: Тесты**

Run: `npx vitest run tests/domain/entities/book.test.ts`
Expected: PASS.

- [ ] **Step 5: tsc**

Run: `npx tsc --noEmit`
Expected: чисто.

- [ ] **Step 6: Коммит**

```bash
git add src/domain/entities/book.ts tests/domain/entities/book.test.ts
git commit -m "Домен: завершённая книга всегда получает месяц и год прочтения"
```

---

## Task 3: Application — usecase `manage-reading-session`

**Files:**
- Create: `src/application/usecases/manage-reading-session.ts`
- Test: `tests/application/usecases/manage-reading-session.test.ts`

**Interfaces:**
- Consumes: `SessionRepository` (`getById`, `save`, `saveReadingDetails`, `delete`), `createManualSession`/`updateSession` (Task 1), `createReadingDetails` из `@/domain/entities/reading-details`
- Produces:
  ```typescript
  addReadingSession(sessionRepo: SessionRepository, input: {
    userId: UserId; activityId: ActivityId; bookId: BookId
    date: string; durationMs: number
    startPage: number; endPage: number; comment: string | null
  }): Promise<SessionData>

  editReadingSession(sessionRepo: SessionRepository, input: {
    sessionId: SessionId; bookId: BookId
    date?: string; durationMs: number
    startPage: number; endPage: number; comment: string | null
  }): Promise<void>

  deleteReadingSession(sessionRepo: SessionRepository, sessionId: SessionId): Promise<void>
  ```
- Резолв `activityId` — НЕ здесь; вызывающий (book-detail-page) передаёт готовый `activityId` (Task 5).

- [ ] **Step 1: Падающие тесты**

Create `tests/application/usecases/manage-reading-session.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest'
import { addReadingSession, editReadingSession, deleteReadingSession } from '@/application/usecases/manage-reading-session'
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData } from '@/domain/types'

function mockSessionRepo(): SessionRepository {
  return {
    getActive: vi.fn(),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

function stoppedSession(): SessionData {
  return { id: 'session-1', userId: 'user-1', activityId: 'act-1', startedAt: new Date('2026-09-07T06:00:00Z'), stoppedAt: new Date('2026-09-07T08:00:00Z'), durationMs: 2 * 3600000, pausedAt: null, totalPausedMs: 0, date: '2026-09-07', updatedAt: new Date('2026-09-07T08:00:00Z') }
}

describe('addReadingSession', () => {
  it('creates session and reading details', async () => {
    const repo = mockSessionRepo()
    const session = await addReadingSession(repo, {
      userId: 'user-1', activityId: 'act-1', bookId: 'book-1',
      date: '2026-09-06', durationMs: 40 * 60000,
      startPage: 145, endPage: 173, comment: null,
    })
    expect(session.date).toBe('2026-09-06')
    expect(session.durationMs).toBe(40 * 60000)
    expect(repo.save).toHaveBeenCalledOnce()
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
    const details = vi.mocked(repo.saveReadingDetails).mock.calls[0][0]
    expect(details.sessionId).toBe(session.id)
    expect(details.bookId).toBe('book-1')
    expect(details.startPage).toBe(145)
    expect(details.endPage).toBe(173)
  })

  it('rejects endPage below startPage', async () => {
    const repo = mockSessionRepo()
    await expect(addReadingSession(repo, {
      userId: 'u', activityId: 'a', bookId: 'b',
      date: '2026-09-06', durationMs: 60000, startPage: 200, endPage: 100, comment: null,
    })).rejects.toThrow('Конечная страница не может быть меньше начальной')
  })
})

describe('editReadingSession', () => {
  it('updates duration and re-saves details, keeps startedAt', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1',
      durationMs: 40 * 60000, startPage: 145, endPage: 173, comment: 'ок',
    })
    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.durationMs).toBe(40 * 60000)
    expect(saved.startedAt).toEqual(new Date('2026-09-07T06:00:00Z'))
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
  })

  it('moves session when date given', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1', date: '2026-08-20',
      durationMs: 25 * 60000, startPage: 10, endPage: 30, comment: null,
    })
    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.date).toBe('2026-08-20')
    expect(saved.startedAt).toEqual(new Date('2026-08-20T12:00:00.000Z'))
  })

  it('throws when session missing', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(null)
    await expect(editReadingSession(repo, {
      sessionId: 'nope', bookId: 'b', durationMs: 60000, startPage: 1, endPage: 2, comment: null,
    })).rejects.toThrow('Сессия не найдена')
  })
})

describe('deleteReadingSession', () => {
  it('delegates to repo.delete', async () => {
    const repo = mockSessionRepo()
    await deleteReadingSession(repo, 'session-1')
    expect(repo.delete).toHaveBeenCalledWith('session-1')
  })
})
```

- [ ] **Step 2: Прогнать — падают**

Run: `npx vitest run tests/application/usecases/manage-reading-session.test.ts`
Expected: FAIL — модуль не найден.

- [ ] **Step 3: Реализация**

Create `src/application/usecases/manage-reading-session.ts`:
```typescript
import { SessionData, UserId, ActivityId, BookId, SessionId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { createManualSession, updateSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

interface AddReadingSessionInput {
  userId: UserId
  activityId: ActivityId
  bookId: BookId
  date: string
  durationMs: number
  startPage: number
  endPage: number
  comment: string | null
}

export async function addReadingSession(
  sessionRepo: SessionRepository,
  input: AddReadingSessionInput,
): Promise<SessionData> {
  const session = createManualSession({
    userId: input.userId,
    activityId: input.activityId,
    date: input.date,
    durationMs: input.durationMs,
  })
  const details = createReadingDetails({
    sessionId: session.id,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment,
  })
  await sessionRepo.save(session)
  await sessionRepo.saveReadingDetails(details)
  return session
}

interface EditReadingSessionInput {
  sessionId: SessionId
  bookId: BookId
  date?: string
  durationMs: number
  startPage: number
  endPage: number
  comment: string | null
}

export async function editReadingSession(
  sessionRepo: SessionRepository,
  input: EditReadingSessionInput,
): Promise<void> {
  const session = await sessionRepo.getById(input.sessionId)
  if (!session) {
    throw new Error('Сессия не найдена')
  }
  const updated = updateSession(session, { date: input.date, durationMs: input.durationMs })
  const details = createReadingDetails({
    sessionId: input.sessionId,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment,
  })
  await sessionRepo.save(updated)
  await sessionRepo.saveReadingDetails(details)
}

export async function deleteReadingSession(
  sessionRepo: SessionRepository,
  sessionId: SessionId,
): Promise<void> {
  await sessionRepo.delete(sessionId)
}
```

- [ ] **Step 4: Тесты**

Run: `npx vitest run tests/application/usecases/manage-reading-session.test.ts`
Expected: PASS.

- [ ] **Step 5: tsc**

Run: `npx tsc --noEmit`
Expected: чисто.

- [ ] **Step 6: Коммит**

```bash
git add src/application/usecases/manage-reading-session.ts tests/application/usecases/manage-reading-session.test.ts
git commit -m "Юзкейс manage-reading-session: добавление, правка и удаление читательской сессии"
```

---

## Task 4: Presentation — компонент `SessionForm`

**Files:**
- Create: `src/presentation/components/session-form.tsx`

**Interfaces:**
- Produces:
  ```typescript
  interface SessionFormValues {
    date: string      // 'YYYY-MM-DD'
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
  export function SessionForm(props: SessionFormProps): JSX.Element
  ```
- Consumes: ничего из проекта кроме стилей Tailwind/MD3-токенов (см. `reading-stop-form.tsx` как образец классов).

- [ ] **Step 1: Реализация**

Create `src/presentation/components/session-form.tsx`. Требования к поведению:
- Поля: **Дата** (`<input type="date">`, `max` = сегодня), **Сколько минут** (`type="number"`, `min={1}`), **Страница с** / **Страница по** (`type="number"`, `min={0}`), **Комментарий** (`textarea`, необязательно).
- `initial` предзаполняет поля. `mode='add'`: дата по умолчанию — сегодня (`new Date().toISOString().slice(0,10)`), минуты/страница-по пусты, страница-с из `initial.startPage ?? 0`.
- Локальный `error: string | null`.
- Валидация на сабмите:
  - минуты — целое ≥ 1, иначе `error = 'Укажите сколько минут читали'`
  - `endPage >= startPage`, иначе `error = 'Конечная страница не может быть меньше начальной'`
  - дата не в будущем, иначе `error = 'Дата не может быть в будущем'`
- Мягкое предупреждение (не блокирует сабмит), показывать под полем «Страница по» когда `totalPages != null && endPage > totalPages`: `В книге {totalPages} страниц`.
- Кнопка сабмита: `mode='add'` → «Добавить», `mode='edit'` → «Сохранить». `disabled` пока идёт `loading` или пустые минуты/страница-по.
- Если `onDelete` передан — кнопка «Удалить» (красная, с `confirm('Удалить эту сессию?')`), под формой.
- Кнопка «Отмена» → `onCancel`.
- `onSubmit` вызывается с `{ date, minutes: Number(minutes), startPage: Number(startPage), endPage: Number(endPage), comment: comment.trim() }`. Обернуть в `try/finally` со `setLoading`.
- Классы стилей — в духе `reading-stop-form.tsx` (`bg-surface-container-lowest`, `rounded-xl`, `text-on-surface`, `focus:ring-2` и т.п.). Контейнер: `<section className="space-y-5">`.

```typescript
import { useState, FormEvent } from 'react'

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

const today = () => new Date().toISOString().slice(0, 10)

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
          <button type="submit" disabled={loading || !minutes || !endPage}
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
```

- [ ] **Step 2: tsc**

Run: `npx tsc --noEmit`
Expected: чисто.

- [ ] **Step 3: vitest — ничего не сломано**

Run: `npx vitest run`
Expected: как раньше (1 known failure `session.isExpired`, остальное зелёное).

- [ ] **Step 4: Коммит**

```bash
git add src/presentation/components/session-form.tsx
git commit -m "Компонент SessionForm: общая форма сессии для добавления и правки"
```

---

## Task 5: Presentation — кнопка «+ Добавить чтение» и правка сессий на странице книги

**Files:**
- Modify: `src/presentation/pages/book-detail-page.tsx`

**Interfaces:**
- Consumes: `addReadingSession`, `editReadingSession`, `deleteReadingSession` (Task 3); `SessionForm`, `SessionFormValues` (Task 4); `useRepositories().sessionRepo`; `useActivities().activeActivities`; `useBooks()` (для `refresh` книги после возможного будущего финиша — в этой задаче не финишим).
- Резолв `activityId` для новой сессии:
  ```typescript
  const readingActivityId =
    diaryEntries[0]?.session.activityId
    ?? activeActivities.find((a) => a.type === 'reading')?.id
  ```

- [ ] **Step 1: Добавить состояние и импорты**

В начало `book-detail-page.tsx` добавить импорты:
```typescript
import { SessionForm, SessionFormValues } from '@/presentation/components/session-form'
import { useActivities } from '@/presentation/hooks/use-activities'
import { addReadingSession, editReadingSession, deleteReadingSession } from '@/application/usecases/manage-reading-session'
import { DiaryEntry } from ... // если тип не экспортируется — оставить локальным, см. ниже
```
`DiaryEntry` уже объявлен в этом файле — использовать его.

В теле компонента добавить:
```typescript
const { activeActivities } = useActivities()
const [sessionEditor, setSessionEditor] = useState<
  | { mode: 'add' }
  | { mode: 'edit'; entry: DiaryEntry }
  | null
>(null)
const [diaryReloadKey, setDiaryReloadKey] = useState(0)
```

В `useEffect` загрузки дневника добавить `diaryReloadKey` в массив зависимостей (рядом с `isRunning`).

- [ ] **Step 2: Обработчики**

Добавить в тело компонента (после `handleStartReading`):
```typescript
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
}

async function handleSessionDelete() {
  if (sessionEditor?.mode !== 'edit') return
  await deleteReadingSession(sessionRepo, sessionEditor.entry.session.id)
  setSessionEditor(null)
  setDiaryReloadKey((k) => k + 1)
}
```

- [ ] **Step 3: Кнопка «+» у заголовка «Дневник»**

Найти заголовок секции дневника (`<h2 ...>Дневник</h2>`, ~строка 347). Обернуть в flex-контейнер с кнопкой:
```tsx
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
```
Если секция «Дневник» рендерится только при `diaryEntries.length > 0` — вынести кнопку так, чтобы она была видна и при пустом дневнике (показывать блок «Дневник» с одной кнопкой, если книга есть).

- [ ] **Step 4: Сделать записи дневника кликабельными**

В рендере сессии внутри `group.entries.map((entry) => ...)` (~строка 400) обернуть содержимое строки в `<button onClick={() => setSessionEditor({ mode: 'edit', entry })} className="w-full text-left ...">` (сохранить существующие классы `px-4 py-2.5 ...`).

- [ ] **Step 5: Модалка формы**

В конец JSX компонента (перед закрывающим `</main>`... фактически после него, как отдельный оверлей — смотри как сделан `showEdit`) добавить:
```tsx
{sessionEditor && book && (
  <div className="fixed inset-0 z-[100] bg-surface overflow-y-auto">
    <main className="pt-12 px-4 max-w-md mx-auto pb-24">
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
    </main>
  </div>
)}
```

- [ ] **Step 6: tsc**

Run: `npx tsc --noEmit`
Expected: чисто. (Если `useActivities` не отдаёт `activeActivities` — проверить хук, использовать корректное имя поля.)

- [ ] **Step 7: vitest**

Run: `npx vitest run`
Expected: без новых падений.

- [ ] **Step 8: Ручная проверка**

`npx vite --host`, войти, открыть книгу:
1. «+ Добавить чтение» → дата сегодня, вписать 30 мин, стр. 10→25, коммент → «Добавить». Запись появилась в дневнике, прогресс книги обновился.
2. Тап по записи → форма заполнена → изменить минуты на 45 → «Сохранить». Запись обновилась.
3. Тап по записи → «Удалить сессию» → подтвердить. Запись исчезла, прогресс пересчитался.
4. Добавить сессию со стр. по > всего страниц → жёлтая подсказка, но сохранить даёт. Книга НЕ уходит в «прочитано».

- [ ] **Step 9: Коммит**

```bash
git add src/presentation/pages/book-detail-page.tsx
git commit -m "Страница книги: добавление, правка и удаление читательских сессий вручную"
```

---

## Task 6: Presentation — стоп-форма: правка минут и вопрос «Дочитала?»

**Files:**
- Modify: `src/presentation/components/reading-stop-form.tsx`
- Modify: `src/presentation/providers/reading-timer-provider.tsx`

**Interfaces:**
- Consumes: `editReadingSession` (Task 3).
- Изменение контракта `ReadingStopForm`:
  - `onStop` меняется на `onSave(values: { minutes: number; endPage: number; comment: string | null }): Promise<void>`
  - остаётся `onFinishBook`, `onRateBook`, `onDismiss`
- `reading-timer-provider`:
  - `handleStopFormSave` → принимает `{ minutes, endPage, comment }`, зовёт `editReadingSession(sessionRepo, { sessionId: lastSessionId, bookId: currentBookId, durationMs: minutes*60000, startPage: lastStartPage, endPage, comment })`
  - `stopReading` захватывает возвращённую из `stop()` остановленную сессию, чтобы знать `lastSessionMs` (уже есть через `elapsedMs`) — доп. изменений не нужно, `lastSessionId` уже сохраняется.

- [ ] **Step 1: `reading-stop-form.tsx` — поле минут + правка сабмита**

В `ReadingStopForm`:
- Пропсы: заменить `onStop` на `onSave: (v: { minutes: number; endPage: number; comment: string | null }) => Promise<void>`.
- Добавить состояние: `const [minutes, setMinutes] = useState(String(Math.round(sessionMs / 60000)))`.
- В форму (перед полем «На какой странице?») добавить блок:
```tsx
<div className="bg-surface-container-lowest p-6 rounded-xl">
  <label className="text-xs font-bold text-[#894e58] uppercase tracking-widest">Сколько читала</label>
  <div className="flex items-center gap-2 mt-2">
    <input
      className="w-24 bg-surface-container-low rounded-xl py-3 px-4 text-2xl font-bold text-on-surface focus:ring-2 focus:ring-[#feb2bd]"
      type="number" inputMode="numeric" min={1}
      value={minutes} onChange={(e) => { setMinutes(e.target.value); setError(null) }}
    />
    <span className="text-on-surface-variant">мин</span>
  </div>
</div>
```
- В `handleSubmit`: добавить проверку `const nMin = Number(minutes); if (!Number.isInteger(nMin) || nMin < 1) { setError('Укажите сколько минут читали'); return }` перед проверкой страницы.
- Мягкое предупреждение под полем страницы: `{totalPages != null && Number(endPage) > totalPages && <p className="text-xs text-amber-600 mt-2">В книге {totalPages} страниц</p>}` (не блокирует).
- Заменить `await onStop(page, comment.trim() || null)` на `await onSave({ minutes: nMin, endPage: page, comment: comment.trim() || null })`.
- Логика ветки завершения — Step 2.

- [ ] **Step 2: `reading-stop-form.tsx` — экран «Дочитала?»**

Сейчас: `if (totalPages && page >= totalPages) { await onFinishBook?.(); setShowBookComplete(true) }`.

Заменить на: не звать `onFinishBook` сразу. Ввести состояние `const [askFinish, setAskFinish] = useState(false)`. После `onSave`:
```typescript
if (totalPages && page >= totalPages) {
  setAskFinish(true)
} else {
  await onDismiss()
}
```

Новый экран (рендерить когда `askFinish && !showBookComplete`):
```tsx
if (askFinish && !showBookComplete) {
  return (
    <section className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center">
      <div className="text-5xl mb-4">📖</div>
      <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">Дочитала «{bookTitle}»?</h2>
      <p className="text-on-surface-variant text-sm mb-8">Страница {/* endPage */} — это конец книги</p>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button
          disabled={loading}
          onClick={async () => { setLoading(true); try { await onFinishBook?.(); setShowBookComplete(true) } finally { setLoading(false) } }}
          className="py-3 rounded-xl bg-primary text-on-primary font-semibold disabled:opacity-50"
        >
          Да, в прочитанные
        </button>
        <button
          disabled={loading}
          onClick={async () => { setLoading(true); try { await onDismiss() } finally { setLoading(false) } }}
          className="py-3 rounded-xl border border-outline-variant/30 text-on-surface-variant"
        >
          Пока нет
        </button>
      </div>
    </section>
  )
}
```
(«Пока нет» → книга остаётся `reading`, сессия и страница уже сохранены.)

Экран `showBookComplete` (конфетти + оценка) — оставить как есть, он идёт после «Да».

- [ ] **Step 3: `reading-timer-provider.tsx` — новый обработчик сохранения**

Импорт: `import { editReadingSession } from '@/application/usecases/manage-reading-session'`.

Заменить `handleStopFormSave`:
```typescript
const handleStopFormSave = useCallback(async (v: { minutes: number; endPage: number; comment: string | null }) => {
  if (lastSessionId && currentBookId) {
    await editReadingSession(sessionRepo, {
      sessionId: lastSessionId,
      bookId: currentBookId,
      durationMs: v.minutes * 60000,
      startPage: lastStartPage,
      endPage: v.endPage,
      comment: v.comment,
    })
  }
}, [lastSessionId, currentBookId, lastStartPage, sessionRepo])
```
(`editReadingSession` без `date` — сессия остаётся «сегодня», `startedAt` не двигается.)

Обновить тип в `ReadingTimerContextValue`: `handleStopFormSave: (v: { minutes: number; endPage: number; comment: string | null }) => Promise<void>`.

- [ ] **Step 4: `mini-player.tsx` — обновить проп**

В `mini-player.tsx` (~строка 88) заменить `onStop={handleStopFormSave}` на `onSave={handleStopFormSave}`.

- [ ] **Step 5: tsc**

Run: `npx tsc --noEmit`
Expected: чисто. Починить все несоответствия типов пропсов `ReadingStopForm`.

- [ ] **Step 6: vitest**

Run: `npx vitest run`
Expected: без новых падений. (`stop-timer.test.ts` не затронут — usecase не меняли.)

- [ ] **Step 7: Ручная проверка**

`npx vite --host`:
1. Запустить чтение, подождать, стоп → в форме поле «Сколько читала» предзаполнено. Изменить на 40, стр. 173 → «Завершить». Открыть книгу → сессия 40 мин, стр. до 173.
2. Стоп с введённой страницей ≥ всего страниц → экран «Дочитала „…"?» → «Пока нет» → книга осталась в «Читаю», сессия сохранена.
3. Повторить → «Да, в прочитанные» → конфетти, оценка, «Готово» → книга в «Прочитано» под текущим месяцем (не в «Без даты»).
4. Ввести абсурдную страницу (10000) → жёлтая подсказка про число страниц, но «Завершить» работает.

- [ ] **Step 8: Коммит**

```bash
git add src/presentation/components/reading-stop-form.tsx src/presentation/providers/reading-timer-provider.tsx src/presentation/components/mini-player.tsx
git commit -m "Стоп-форма: правка минут и вопрос «Дочитала книгу?» вместо авто-завершения"
```

---

## Self-Review

**Spec coverage:**
- «Стоп — время правится» → Task 6 ✓
- «+ Добавить чтение» → Task 5 ✓
- «Правка / удаление прошлой сессии» → Task 5 ✓
- «Завершение книги — вопрос» → Task 6 ✓
- `createManualSession` / `updateSession` → Task 1 ✓
- `finishBook` месяц/год → Task 2 ✓
- usecase add/edit/delete → Task 3 ✓
- резолв `activityId` из сессий книги → Task 5 Step 2 ✓
- мягкое предупреждение про `total_pages` → Task 4 + Task 6 ✓
- крайние случаи (минуты 0, дата в будущем, endPage<startPage, активную сессию не удаляем) → Task 4 (форма add/edit) + Task 6 (стоп). Активная сессия: у неё нет записи в дневнике, поэтому в edit-режим не попадает ✓

**Placeholder scan:** код приведён целиком для domain/application; для UI даны полные фрагменты + требования. Нет «TODO / handle edge cases».

**Type consistency:**
- `SessionFormValues` (Task 4) ↔ используется в Task 5 `handleSessionSubmit` ✓
- `addReadingSession` / `editReadingSession` / `deleteReadingSession` сигнатуры (Task 3) ↔ вызовы в Task 5 и Task 6 ✓
- `editReadingSession` принимает `bookId` — передаётся и в Task 5, и в Task 6 ✓
- `ReadingStopForm` `onSave` (Task 6) ↔ `mini-player.tsx` Step 4 ✓
- `createManualSession` / `updateSession` (Task 1) ↔ usecase (Task 3) ✓

**Известные допущения для исполнителя:**
- `useActivities()` отдаёт `activeActivities: ActivityData[]` — проверить фактическое имя поля в `src/presentation/hooks/use-activities.ts`, поправить в Task 5 если отличается.
- Секция «Дневник» в `book-detail-page.tsx` сейчас за `diaryEntries.length > 0` — Task 5 Step 3 требует показывать кнопку «+» и при пустом дневнике.
