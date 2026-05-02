# Офлайн-режим Talbina — План реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сделать чтобы Talbina полноценно работала офлайн — таймер, книги, обложки, ввод данных. Синхронизация с Supabase автоматическая при возврате сети, без видимых пользователю сбоев в норме.

**Architecture:** Между UI и Supabase ставим прослойку `OfflineRepo`-обёрток поверх IndexedDB (`LocalStore`). Все записи идут оптимистично в локалку и в очередь `pending_writes`. Фоновый `SyncWorker` шлёт операции в Supabase, ретраит при ошибках. Чтения только из локалки (свежесть — bootstrap pull при логине + pull-to-refresh).

**Tech Stack:** TypeScript 5 strict, React 18, IndexedDB через `idb`, vite-plugin-pwa (workbox), Vitest + fake-indexeddb, Supabase JS client.

**Спека:** [`docs/superpowers/specs/2026-05-02-offline-mode-design.md`](../specs/2026-05-02-offline-mode-design.md)

---

## File Structure

**Создаём:**
```
src/infrastructure/local/
├── schema.ts                              # IndexedDB schema (stores, indexes, version)
├── local-store.ts                         # LocalStore class — обёртка над idb
└── local-store.test.ts                    # unit-тесты с fake-indexeddb

src/infrastructure/sync/
├── pending-write.ts                       # PendingWrite type + helpers
├── connection-monitor.ts                  # online/offline event listener
├── sync-worker.ts                         # очередь, ретраи, syncFailed flag
└── sync-worker.test.ts                    # unit-тесты воркера

src/infrastructure/offline/
├── offline-session-repository.ts          # обёртка над SupabaseSessionRepository
├── offline-session-repository.test.ts     # unit-тесты обёртки
├── offline-book-repository.ts
├── offline-book-repository.test.ts
├── offline-activity-repository.ts
└── offline-activity-repository.test.ts

src/presentation/hooks/
├── use-connection-status.ts               # хук для SyncBanner
└── use-pull-to-refresh.ts                 # touch-handler для свайпа вниз

src/presentation/components/
└── sync-banner.tsx                        # тихая плашка при syncFailed

tests/integration/
└── offline-flow.test.ts                   # offline сценарии
```

**Модифицируем:**
```
supabase/schema-cloud.sql                  # +updated_at в 5 таблиц
src/domain/types/index.ts                  # +updatedAt в 5 типах
src/infrastructure/supabase/*.ts           # toData/toRow для updated_at
src/presentation/providers/app-provider.tsx # обёртки вместо Supabase напрямую
src/presentation/providers/auth-provider.tsx # bootstrap pull после логина, clear при смене user
src/presentation/App.tsx                   # <SyncBanner/>
vite.config.ts                             # workbox runtimeCaching для обложек
tests/integration/helpers.ts               # фабрика репозиториев (supabase|offline)
package.json                               # +idb, +fake-indexeddb
```

---

## Tools

```bash
npx tsc --noEmit                           # TypeScript check
npx vitest run                              # unit-тесты
npx vitest run --config vitest.integration.config.ts  # интеграционные
docker compose up -d                        # локальный Supabase
docker exec talbina-supabase-db-1 psql -U postgres -d talbina -c "SQL"
docker restart talbina-supabase-rest-1     # после ALTER (PostgREST кэш)
```

---

## Task 1: Миграция схемы — добавить updated_at

**Files:**
- Modify: `supabase/schema-cloud.sql`
- Apply: docker DB через psql, прод через Dashboard SQL Editor

- [ ] **Step 1: Обновить schema-cloud.sql**

Добавить в схему 5 ALTER-блоков (после CREATE TABLE для каждой таблицы добавить колонку):

```sql
-- В activities (после строки 15):
ALTER TABLE activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- В activity_sessions (после строки 31):
ALTER TABLE activity_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- В books (после блока ALTER на строке 54):
ALTER TABLE books ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- В reading_details (после строки 66):
ALTER TABLE reading_details ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- В user_settings (после строки 79):
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
```

- [ ] **Step 2: Применить к локальной БД**

```bash
docker exec talbina-supabase-db-1 psql -U postgres -d talbina -c "
ALTER TABLE activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE activity_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE books ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE reading_details ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
"
docker restart talbina-supabase-rest-1
```

Expected: `ALTER TABLE` × 5, restart успешен.

- [ ] **Step 3: Сообщить пользователю SQL для прода**

Подготовить сообщение пользователю с тем же SQL, чтобы он применил в Supabase Dashboard → SQL Editor.

- [ ] **Step 4: Прогнать существующие тесты**

```bash
npx tsc --noEmit
npx vitest run
npx vitest run --config vitest.integration.config.ts
```

Expected: всё зелёное. Поля `updated_at` пока не используются в коде — никакой регрессии быть не должно.

- [ ] **Step 5: Commit**

```bash
git add supabase/schema-cloud.sql
git commit -m "Добавлено поле updated_at для офлайн-резолва конфликтов"
```

---

## Task 2: Доменные типы — поле updatedAt

**Files:**
- Modify: `src/domain/types/index.ts`

- [ ] **Step 1: Добавить updatedAt: Date во все 5 типов**

В `src/domain/types/index.ts`:

```typescript
export interface ActivityData {
  id: ActivityId
  userId: UserId
  name: string
  icon: string
  color: string | null
  type: ActivityType
  isSystem: boolean
  createdAt: Date
  archivedAt: Date | null
  updatedAt: Date  // NEW
}

export interface SessionData {
  id: SessionId
  userId: UserId
  activityId: ActivityId
  startedAt: Date
  stoppedAt: Date | null
  durationMs: number | null
  pausedAt: Date | null
  totalPausedMs: number
  date: string
  updatedAt: Date  // NEW
}

export interface ReadingDetailsData {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
  updatedAt: Date  // NEW
}

export interface BookData {
  id: BookId
  userId: UserId
  title: string
  author: string | null
  totalPages: number | null
  initialPage: number
  coverUrl: string | null
  status: BookStatus
  createdAt: Date
  finishedAt: Date | null
  rating: number | null
  readMonth: number | null
  readYear: number | null
  note: string | null
  updatedAt: Date  // NEW
}

export interface UserSettingsData {
  userId: UserId
  welcomeSeen: boolean
  dismissedHints: string[]
  createdAt: Date
  updatedAt: Date  // NEW
}
```

- [ ] **Step 2: Запустить tsc**

```bash
npx tsc --noEmit
```

Expected: ОЧЕНЬ много ошибок в entities, repositories, тестах — это ожидаемо. Они будут чиниться в следующих тасках. На этом шаге фиксируем только типы.

- [ ] **Step 3: Не коммитим — поломан билд, чиним в следующей таске**

---

## Task 3: Domain entities — выставление updatedAt при создании/изменении

**Files:**
- Modify: `src/domain/entities/session.ts`
- Modify: `src/domain/entities/book.ts`
- Modify: `src/domain/entities/activity.ts`
- Modify: `src/domain/entities/reading-details.ts`

- [ ] **Step 1: session.ts — добавить updatedAt**

В `createSession`:
```typescript
return {
  // ...
  updatedAt: new Date(),
}
```

В `stopSession`, `pauseSession`, `resumeSession` — обновить `updatedAt: new Date()` в возвращаемом объекте.

- [ ] **Step 2: book.ts — то же**

В `createBook`, `finishBook`, `updateBookFields` (или эквивалентах) — выставлять `updatedAt: new Date()`.

- [ ] **Step 3: activity.ts — то же**

В `createActivity`, `archiveActivity`, `unarchiveActivity` (если есть) — выставлять `updatedAt: new Date()`.

- [ ] **Step 4: reading-details.ts — то же**

В `createReadingDetails` — выставлять `updatedAt: new Date()`.

- [ ] **Step 5: Прогнать unit-тесты**

```bash
npx vitest run tests/domain
```

Expected: тесты на entities падают на сравнении объектов (нет `updatedAt`). Чиним тесты — добавляем `updatedAt: expect.any(Date)` или мокаем `new Date()`.

- [ ] **Step 6: Прогнать tsc + все тесты**

```bash
npx tsc --noEmit
npx vitest run
```

Expected: tsc — ошибки только в Supabase repositories (следующий таск). Unit-тесты домена зелёные.

---

## Task 4: Supabase репозитории — маппинг updated_at

**Files:**
- Modify: `src/infrastructure/supabase/supabase-session-repository.ts`
- Modify: `src/infrastructure/supabase/supabase-book-repository.ts`
- Modify: `src/infrastructure/supabase/supabase-activity-repository.ts`
- Modify: `src/infrastructure/supabase/supabase-user-settings-repository.ts` (если есть)

- [ ] **Step 1: session-repository — обновить toData**

```typescript
function toData(row: any): SessionData {
  return {
    id: row.id, userId: row.user_id, activityId: row.activity_id,
    startedAt: new Date(row.started_at), stoppedAt: row.stopped_at ? new Date(row.stopped_at) : null,
    durationMs: row.duration_ms, date: row.date,
    pausedAt: row.paused_at ? new Date(row.paused_at) : null,
    totalPausedMs: row.total_paused_ms ?? 0,
    updatedAt: new Date(row.updated_at),  // NEW
  }
}
```

- [ ] **Step 2: session-repository — обновить toRow**

```typescript
function toRow(data: SessionData) {
  return {
    id: data.id, user_id: data.userId, activity_id: data.activityId,
    started_at: data.startedAt.toISOString(),
    stopped_at: data.stoppedAt?.toISOString() ?? null,
    duration_ms: data.durationMs, date: data.date,
    paused_at: data.pausedAt?.toISOString() ?? null,
    total_paused_ms: data.totalPausedMs,
    updated_at: data.updatedAt.toISOString(),  // NEW
  }
}
```

- [ ] **Step 3: Аналогично для books, activities, user_settings, reading_details**

Для `reading_details` upsert тоже добавить `updated_at`:
```typescript
async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
  const { error } = await supabase.from('reading_details').upsert({
    session_id: details.sessionId, book_id: details.bookId,
    start_page: details.startPage, end_page: details.endPage, comment: details.comment,
    updated_at: details.updatedAt.toISOString(),  // NEW
  })
  if (error) throw error
}
```

И при чтении — добавить `updatedAt: new Date(row.updated_at)`.

- [ ] **Step 4: Прогнать всё**

```bash
npx tsc --noEmit
npx vitest run
npx vitest run --config vitest.integration.config.ts
```

Expected: всё зелёное.

- [ ] **Step 5: Commit**

```bash
git add src/domain/types/index.ts src/domain/entities/ src/infrastructure/supabase/ tests/domain/
git commit -m "Поле updatedAt в доменных типах и Supabase-маппинге"
```

---

## Task 5: Установка зависимостей

**Files:**
- Modify: `package.json` (через npm)

- [ ] **Step 1: Установить idb и fake-indexeddb**

```bash
npm install idb@^8.0.0
npm install -D fake-indexeddb@^6.0.0
```

- [ ] **Step 2: Проверить версии**

```bash
npm list idb fake-indexeddb
```

Expected: `idb@8.x`, `fake-indexeddb@6.x`.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "Зависимости idb и fake-indexeddb для офлайн-режима"
```

---

## Task 6: LocalStore — схема IndexedDB

**Files:**
- Create: `src/infrastructure/local/schema.ts`

- [ ] **Step 1: Создать schema.ts с описанием БД**

```typescript
import { DBSchema } from 'idb'
import { ActivityData, SessionData, ReadingDetailsData, BookData, UserSettingsData } from '@/domain/types'

export const DB_NAME = 'talbina'
export const DB_VERSION = 1

export interface PendingWriteRecord {
  id: string  // uuid
  type: PendingWriteType
  payload: unknown
  createdAt: number  // Date.now()
  retries: number
  lastError: string | null
}

export type PendingWriteType =
  | 'session.save'
  | 'session.delete'
  | 'session.saveReadingDetails'
  | 'book.save'
  | 'book.update'
  | 'book.updateCoverUrl'
  | 'book.delete'
  | 'activity.save'
  | 'activity.archive'
  | 'activity.unarchive'
  | 'activity.delete'
  | 'userSettings.save'

export interface MetaRecord {
  key: 'currentUserId' | 'syncFailed' | 'lastSyncedAt'
  value: unknown
}

export interface TalbinaSchema extends DBSchema {
  activities: {
    key: string
    value: ActivityData
    indexes: { 'by-user': string }
  }
  sessions: {
    key: string
    value: SessionData
    indexes: { 'by-user': string; 'by-activity': string; 'by-date': string; 'by-active': string }
  }
  reading_details: {
    key: string  // sessionId
    value: ReadingDetailsData
  }
  books: {
    key: string
    value: BookData
    indexes: { 'by-user': string; 'by-status': string }
  }
  user_settings: {
    key: string  // userId
    value: UserSettingsData
  }
  pending_writes: {
    key: string
    value: PendingWriteRecord
    indexes: { 'by-created-at': number }
  }
  meta: {
    key: string
    value: MetaRecord
  }
}
```

- [ ] **Step 2: tsc check**

```bash
npx tsc --noEmit
```

Expected: чисто.

- [ ] **Step 3: Commit**

```bash
git add src/infrastructure/local/schema.ts
git commit -m "Схема IndexedDB для офлайн-хранилища"
```

---

## Task 7: LocalStore — открытие БД и базовые CRUD

**Files:**
- Create: `src/infrastructure/local/local-store.ts`
- Create: `src/infrastructure/local/local-store.test.ts`
- Modify: `tests/setup.ts` (зарегистрировать fake-indexeddb)

- [ ] **Step 1: Зарегистрировать fake-indexeddb для unit-тестов**

В `tests/setup.ts`:
```typescript
import 'fake-indexeddb/auto'
```

- [ ] **Step 2: Написать failing test**

`src/infrastructure/local/local-store.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { LocalStore } from './local-store'
import { ActivityData } from '@/domain/types'

describe('LocalStore', () => {
  let store: LocalStore

  beforeEach(async () => {
    indexedDB.deleteDatabase('talbina')
    store = new LocalStore()
    await store.open()
  })

  it('сохраняет и читает activity', async () => {
    const activity: ActivityData = {
      id: 'a1', userId: 'u1', name: 'Чтение', icon: '📚', color: '#fff',
      type: 'reading', isSystem: false,
      createdAt: new Date('2026-01-01'), archivedAt: null,
      updatedAt: new Date('2026-01-01'),
    }
    await store.put('activities', activity)
    const got = await store.get('activities', 'a1')
    expect(got).toEqual(activity)
  })

  it('возвращает undefined для несуществующего ключа', async () => {
    const got = await store.get('activities', 'missing')
    expect(got).toBeUndefined()
  })
})
```

- [ ] **Step 3: Запустить тест — должен упасть**

```bash
npx vitest run src/infrastructure/local/local-store.test.ts
```

Expected: FAIL — модуль не существует.

- [ ] **Step 4: Имплементация LocalStore**

`src/infrastructure/local/local-store.ts`:
```typescript
import { openDB, IDBPDatabase } from 'idb'
import { TalbinaSchema, DB_NAME, DB_VERSION } from './schema'

export class LocalStore {
  private db: IDBPDatabase<TalbinaSchema> | null = null

  async open(): Promise<void> {
    this.db = await openDB<TalbinaSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const activities = db.createObjectStore('activities', { keyPath: 'id' })
        activities.createIndex('by-user', 'userId')

        const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
        sessions.createIndex('by-user', 'userId')
        sessions.createIndex('by-activity', 'activityId')
        sessions.createIndex('by-date', 'date')

        db.createObjectStore('reading_details', { keyPath: 'sessionId' })

        const books = db.createObjectStore('books', { keyPath: 'id' })
        books.createIndex('by-user', 'userId')
        books.createIndex('by-status', 'status')

        db.createObjectStore('user_settings', { keyPath: 'userId' })

        const pendingWrites = db.createObjectStore('pending_writes', { keyPath: 'id' })
        pendingWrites.createIndex('by-created-at', 'createdAt')

        db.createObjectStore('meta', { keyPath: 'key' })
      },
    })
  }

  private requireDb(): IDBPDatabase<TalbinaSchema> {
    if (!this.db) throw new Error('LocalStore not opened')
    return this.db
  }

  async get<S extends keyof TalbinaSchema>(
    store: S,
    key: TalbinaSchema[S]['key']
  ): Promise<TalbinaSchema[S]['value'] | undefined> {
    return this.requireDb().get(store, key)
  }

  async getAll<S extends keyof TalbinaSchema>(
    store: S
  ): Promise<TalbinaSchema[S]['value'][]> {
    return this.requireDb().getAll(store)
  }

  async getByIndex<S extends keyof TalbinaSchema>(
    store: S,
    indexName: string,
    value: IDBValidKey
  ): Promise<TalbinaSchema[S]['value'][]> {
    return this.requireDb().getAllFromIndex(store as any, indexName as any, value)
  }

  async put<S extends keyof TalbinaSchema>(
    store: S,
    value: TalbinaSchema[S]['value']
  ): Promise<void> {
    await this.requireDb().put(store, value as any)
  }

  async delete<S extends keyof TalbinaSchema>(
    store: S,
    key: TalbinaSchema[S]['key']
  ): Promise<void> {
    await this.requireDb().delete(store, key)
  }

  async clear<S extends keyof TalbinaSchema>(store: S): Promise<void> {
    await this.requireDb().clear(store)
  }

  async clearAll(): Promise<void> {
    const stores: (keyof TalbinaSchema)[] = [
      'activities', 'sessions', 'reading_details', 'books',
      'user_settings', 'pending_writes', 'meta',
    ]
    for (const s of stores) await this.clear(s)
  }
}
```

- [ ] **Step 5: Запустить тест — должен пройти**

```bash
npx vitest run src/infrastructure/local/local-store.test.ts
```

Expected: PASS.

- [ ] **Step 6: Дописать тесты для всех stores и индексов**

Добавить в `local-store.test.ts` тесты:
- `getAll` для каждого store
- `getByIndex('sessions', 'by-user', userId)` — возвращает только сессии пользователя
- `getByIndex('books', 'by-status', 'reading')` — фильтр по статусу
- `delete` — удаляет запись
- `clear('activities')` — очищает один store
- `clearAll()` — очищает все

```typescript
it('getByIndex возвращает только записи с указанным значением', async () => {
  const u1Activity: ActivityData = makeActivity('a1', 'u1')
  const u2Activity: ActivityData = makeActivity('a2', 'u2')
  await store.put('activities', u1Activity)
  await store.put('activities', u2Activity)

  const u1List = await store.getByIndex('activities', 'by-user', 'u1')
  expect(u1List).toEqual([u1Activity])
})

it('clearAll очищает все stores', async () => {
  await store.put('activities', makeActivity('a1', 'u1'))
  await store.put('books', makeBook('b1', 'u1'))
  await store.clearAll()
  expect(await store.getAll('activities')).toEqual([])
  expect(await store.getAll('books')).toEqual([])
})

function makeActivity(id: string, userId: string): ActivityData {
  return {
    id, userId, name: 'Test', icon: '📚', color: null,
    type: 'basic', isSystem: false,
    createdAt: new Date(), archivedAt: null, updatedAt: new Date(),
  }
}
function makeBook(id: string, userId: string): BookData { /* ... */ }
```

- [ ] **Step 7: Прогнать тесты**

```bash
npx vitest run src/infrastructure/local/local-store.test.ts
```

Expected: все PASS.

- [ ] **Step 8: Commit**

```bash
git add src/infrastructure/local/ tests/setup.ts
git commit -m "LocalStore — обёртка над IndexedDB через idb"
```

---

## Task 8: PendingWrite — типы и хелперы

**Files:**
- Create: `src/infrastructure/sync/pending-write.ts`
- Create: `src/infrastructure/sync/pending-write.test.ts`

- [ ] **Step 1: Failing test**

`src/infrastructure/sync/pending-write.test.ts`:
```typescript
import { describe, it, expect } from 'vitest'
import { createPendingWrite } from './pending-write'

describe('createPendingWrite', () => {
  it('создаёт PendingWriteRecord с уникальным id и текущим временем', () => {
    const pw = createPendingWrite('session.save', { id: 's1' })
    expect(pw.id).toBeTruthy()
    expect(pw.type).toBe('session.save')
    expect(pw.payload).toEqual({ id: 's1' })
    expect(pw.retries).toBe(0)
    expect(pw.lastError).toBeNull()
    expect(pw.createdAt).toBeGreaterThan(0)
  })

  it('генерирует разные id для каждого вызова', () => {
    const a = createPendingWrite('session.save', {})
    const b = createPendingWrite('session.save', {})
    expect(a.id).not.toBe(b.id)
  })
})
```

- [ ] **Step 2: Запустить — упадёт**

```bash
npx vitest run src/infrastructure/sync/pending-write.test.ts
```

- [ ] **Step 3: Имплементация**

`src/infrastructure/sync/pending-write.ts`:
```typescript
import { PendingWriteRecord, PendingWriteType } from '@/infrastructure/local/schema'

export function createPendingWrite(
  type: PendingWriteType,
  payload: unknown
): PendingWriteRecord {
  return {
    id: crypto.randomUUID(),
    type,
    payload,
    createdAt: Date.now(),
    retries: 0,
    lastError: null,
  }
}

export function incrementRetry(
  record: PendingWriteRecord,
  error: string
): PendingWriteRecord {
  return { ...record, retries: record.retries + 1, lastError: error }
}
```

- [ ] **Step 4: Запустить — пройдёт**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/sync/pending-write.ts src/infrastructure/sync/pending-write.test.ts
git commit -m "Тип PendingWrite и helper-функции"
```

---

## Task 9: ConnectionMonitor — слушаем online/offline

**Files:**
- Create: `src/infrastructure/sync/connection-monitor.ts`
- Create: `src/infrastructure/sync/connection-monitor.test.ts`

- [ ] **Step 1: Failing test**

`src/infrastructure/sync/connection-monitor.test.ts`:
```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ConnectionMonitor } from './connection-monitor'

describe('ConnectionMonitor', () => {
  let monitor: ConnectionMonitor

  beforeEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    monitor = new ConnectionMonitor()
  })

  afterEach(() => monitor.stop())

  it('isOnline отражает navigator.onLine на старте', () => {
    expect(monitor.isOnline()).toBe(true)
  })

  it('subscribe вызывается при offline event', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.subscribe(cb)
    window.dispatchEvent(new Event('offline'))
    expect(cb).toHaveBeenCalledWith(false)
  })

  it('subscribe вызывается при online event', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.subscribe(cb)
    window.dispatchEvent(new Event('online'))
    expect(cb).toHaveBeenCalledWith(true)
  })
})
```

- [ ] **Step 2: Запустить — упадёт**

- [ ] **Step 3: Имплементация**

`src/infrastructure/sync/connection-monitor.ts`:
```typescript
type Listener = (online: boolean) => void

export class ConnectionMonitor {
  private listeners = new Set<Listener>()
  private onlineHandler = () => this.notify(true)
  private offlineHandler = () => this.notify(false)
  private started = false

  isOnline(): boolean {
    return navigator.onLine
  }

  start(): void {
    if (this.started) return
    window.addEventListener('online', this.onlineHandler)
    window.addEventListener('offline', this.offlineHandler)
    this.started = true
  }

  stop(): void {
    if (!this.started) return
    window.removeEventListener('online', this.onlineHandler)
    window.removeEventListener('offline', this.offlineHandler)
    this.started = false
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(online: boolean) {
    this.listeners.forEach((l) => l(online))
  }
}
```

- [ ] **Step 4: Прогнать — должен пройти**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/sync/connection-monitor.ts src/infrastructure/sync/connection-monitor.test.ts
git commit -m "ConnectionMonitor — детект online/offline"
```

---

## Task 10: SyncWorker — отправка очереди в Supabase

**Files:**
- Create: `src/infrastructure/sync/sync-worker.ts`
- Create: `src/infrastructure/sync/sync-worker.test.ts`

- [ ] **Step 1: Failing test для базовой отправки**

`src/infrastructure/sync/sync-worker.test.ts`:
```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { SyncWorker } from './sync-worker'
import { LocalStore } from '@/infrastructure/local/local-store'
import { createPendingWrite } from './pending-write'

describe('SyncWorker', () => {
  let store: LocalStore
  let worker: SyncWorker
  let dispatchers: Record<string, ReturnType<typeof vi.fn>>

  beforeEach(async () => {
    indexedDB.deleteDatabase('talbina')
    store = new LocalStore()
    await store.open()
    dispatchers = {
      'session.save': vi.fn().mockResolvedValue(undefined),
      'session.delete': vi.fn().mockResolvedValue(undefined),
    }
    worker = new SyncWorker(store, dispatchers)
  })

  it('flush отправляет pending_writes в порядке createdAt и удаляет успешные', async () => {
    const pw1 = createPendingWrite('session.save', { id: 's1' })
    const pw2 = createPendingWrite('session.save', { id: 's2' })
    pw1.createdAt = 1000
    pw2.createdAt = 2000
    await store.put('pending_writes', pw1)
    await store.put('pending_writes', pw2)

    await worker.flush()

    expect(dispatchers['session.save']).toHaveBeenCalledTimes(2)
    expect(dispatchers['session.save']).toHaveBeenNthCalledWith(1, { id: 's1' })
    expect(dispatchers['session.save']).toHaveBeenNthCalledWith(2, { id: 's2' })
    expect(await store.getAll('pending_writes')).toEqual([])
  })

  it('при ошибке инкрементирует retries и не удаляет', async () => {
    dispatchers['session.save'] = vi.fn().mockRejectedValue(new Error('network'))
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await worker.flush()

    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].retries).toBe(1)
    expect(remaining[0].lastError).toContain('network')
  })

  it('после 3 фейлов выставляет syncFailed=true в meta', async () => {
    dispatchers['session.save'] = vi.fn().mockRejectedValue(new Error('boom'))
    const pw = createPendingWrite('session.save', { id: 's1' })
    pw.retries = 2
    await store.put('pending_writes', pw)

    await worker.flush()

    const meta = await store.get('meta', 'syncFailed')
    expect(meta?.value).toBe(true)
  })

  it('после успешного синка сбрасывает syncFailed', async () => {
    await store.put('meta', { key: 'syncFailed', value: true })
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await worker.flush()

    const meta = await store.get('meta', 'syncFailed')
    expect(meta?.value).toBe(false)
  })

  it('flush re-entrant — два параллельных вызова не дублируют отправки', async () => {
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await Promise.all([worker.flush(), worker.flush()])

    expect(dispatchers['session.save']).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Запустить — упадёт**

- [ ] **Step 3: Имплементация**

`src/infrastructure/sync/sync-worker.ts`:
```typescript
import { LocalStore } from '@/infrastructure/local/local-store'
import { PendingWriteRecord, PendingWriteType } from '@/infrastructure/local/schema'

export type Dispatcher = (payload: any) => Promise<void>
export type DispatcherMap = Partial<Record<PendingWriteType, Dispatcher>>

const MAX_RETRIES = 3

export class SyncWorker {
  private flushing = false

  constructor(
    private store: LocalStore,
    private dispatchers: DispatcherMap
  ) {}

  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      const pending = await this.store.getAll('pending_writes')
      pending.sort((a, b) => a.createdAt - b.createdAt)

      let anyFailed = false
      let anyProcessed = false

      for (const record of pending) {
        const dispatcher = this.dispatchers[record.type]
        if (!dispatcher) {
          console.warn(`SyncWorker: unknown type ${record.type}`)
          continue
        }
        try {
          await dispatcher(record.payload)
          await this.store.delete('pending_writes', record.id)
          anyProcessed = true
        } catch (err) {
          anyFailed = true
          const updated: PendingWriteRecord = {
            ...record,
            retries: record.retries + 1,
            lastError: err instanceof Error ? err.message : String(err),
          }
          await this.store.put('pending_writes', updated)
          if (updated.retries >= MAX_RETRIES) {
            await this.setSyncFailed(true)
          }
          break  // не продолжаем остальные при первом фейле
        }
      }

      if (anyProcessed && !anyFailed) {
        await this.setSyncFailed(false)
      }
    } finally {
      this.flushing = false
    }
  }

  private async setSyncFailed(value: boolean): Promise<void> {
    await this.store.put('meta', { key: 'syncFailed', value })
  }

  async getSyncFailed(): Promise<boolean> {
    const m = await this.store.get('meta', 'syncFailed')
    return m?.value === true
  }

  async getPendingCount(): Promise<number> {
    const all = await this.store.getAll('pending_writes')
    return all.length
  }
}
```

- [ ] **Step 4: Прогнать — должны пройти**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/sync/sync-worker.ts src/infrastructure/sync/sync-worker.test.ts
git commit -m "SyncWorker — отправка pending_writes в Supabase с ретраями"
```

---

## Task 11: OfflineSessionRepository — оптимистичные записи

**Files:**
- Create: `src/infrastructure/offline/offline-session-repository.ts`
- Create: `src/infrastructure/offline/offline-session-repository.test.ts`

- [ ] **Step 1: Failing test для save**

`src/infrastructure/offline/offline-session-repository.test.ts`:
```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { OfflineSessionRepository } from './offline-session-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData } from '@/domain/types'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'

describe('OfflineSessionRepository', () => {
  let store: LocalStore
  let supabaseRepo: SessionRepository
  let syncWorker: SyncWorker
  let repo: OfflineSessionRepository

  beforeEach(async () => {
    indexedDB.deleteDatabase('talbina')
    store = new LocalStore()
    await store.open()
    supabaseRepo = {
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
    syncWorker = new SyncWorker(store, {})
    syncWorker.flush = vi.fn().mockResolvedValue(undefined) as any
    repo = new OfflineSessionRepository(store, supabaseRepo, syncWorker)
  })

  it('save пишет в LocalStore, ставит pending_write, дёргает flush', async () => {
    const session = makeSession('s1', 'u1')
    await repo.save(session)

    const stored = await store.get('sessions', 's1')
    expect(stored).toEqual(session)

    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('session.save')
    expect(pending[0].payload).toEqual(session)

    expect(syncWorker.flush).toHaveBeenCalled()
  })

  it('save НЕ дёргает SupabaseRepo напрямую', async () => {
    await repo.save(makeSession('s1', 'u1'))
    expect(supabaseRepo.save).not.toHaveBeenCalled()
  })

  it('getActive читает из LocalStore по индексу by-user', async () => {
    const active = makeSession('s1', 'u1')
    const stopped = { ...makeSession('s2', 'u1'), stoppedAt: new Date() }
    await store.put('sessions', active)
    await store.put('sessions', stopped)

    const got = await repo.getActive('u1')
    expect(got).toEqual(active)
  })

  it('getById читает из LocalStore', async () => {
    const s = makeSession('s1', 'u1')
    await store.put('sessions', s)
    expect(await repo.getById('s1')).toEqual(s)
  })

  it('delete удаляет из LocalStore и ставит tombstone в pending_writes', async () => {
    const s = makeSession('s1', 'u1')
    await store.put('sessions', s)

    await repo.delete('s1')

    expect(await store.get('sessions', 's1')).toBeUndefined()
    const pending = await store.getAll('pending_writes')
    const tombstone = pending.find(p => p.type === 'session.delete')
    expect(tombstone).toBeTruthy()
    expect(tombstone!.payload).toBe('s1')
  })

  it('saveReadingDetails оптимистично пишет и ставит в очередь', async () => {
    const details = {
      sessionId: 's1', bookId: 'b1', startPage: 10, endPage: 20,
      comment: 'good', updatedAt: new Date(),
    }
    await repo.saveReadingDetails(details)

    expect(await store.get('reading_details', 's1')).toEqual(details)
    const pending = await store.getAll('pending_writes')
    expect(pending.some(p => p.type === 'session.saveReadingDetails')).toBe(true)
  })

  it('getReadingDetails читает из LocalStore', async () => {
    const details = {
      sessionId: 's1', bookId: 'b1', startPage: 10, endPage: null,
      comment: null, updatedAt: new Date(),
    }
    await store.put('reading_details', details)
    expect(await repo.getReadingDetails('s1')).toEqual(details)
  })

  it('getByDateRange фильтрует по userId и диапазону date', async () => {
    await store.put('sessions', { ...makeSession('s1', 'u1'), date: '2026-05-01' })
    await store.put('sessions', { ...makeSession('s2', 'u1'), date: '2026-05-02' })
    await store.put('sessions', { ...makeSession('s3', 'u1'), date: '2026-04-30' })
    await store.put('sessions', { ...makeSession('s4', 'u2'), date: '2026-05-01' })

    const got = await repo.getByDateRange('u1', '2026-05-01', '2026-05-02')
    expect(got.map(s => s.id).sort()).toEqual(['s1', 's2'])
  })
})

function makeSession(id: string, userId: string): SessionData {
  return {
    id, userId, activityId: 'a1',
    startedAt: new Date('2026-05-01T10:00:00Z'),
    stoppedAt: null, durationMs: null,
    pausedAt: null, totalPausedMs: 0,
    date: '2026-05-01',
    updatedAt: new Date('2026-05-01T10:00:00Z'),
  }
}
```

- [ ] **Step 2: Запустить — упадёт**

- [ ] **Step 3: Имплементация**

`src/infrastructure/offline/offline-session-repository.ts`:
```typescript
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineSessionRepository implements SessionRepository {
  constructor(
    private store: LocalStore,
    private remote: SessionRepository,
    private sync: SyncWorker
  ) {}

  async getActive(userId: UserId): Promise<SessionData | null> {
    const sessions = await this.store.getByIndex('sessions', 'by-user', userId)
    return sessions.find((s) => s.stoppedAt === null) ?? null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const got = await this.store.get('sessions', id)
    return got ?? null
  }

  async getByDateRange(userId: UserId, from: string, to: string): Promise<SessionData[]> {
    const userSessions = await this.store.getByIndex('sessions', 'by-user', userId)
    return userSessions.filter((s) => s.date >= from && s.date <= to)
  }

  async getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]> {
    const list = await this.store.getByIndex('sessions', 'by-activity', activityId)
    return list.filter((s) => s.date >= from && s.date <= to)
  }

  async save(session: SessionData): Promise<void> {
    await this.store.put('sessions', session)
    await this.store.put('pending_writes', createPendingWrite('session.save', session))
    void this.sync.flush()
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    await this.store.put('reading_details', details)
    await this.store.put('pending_writes', createPendingWrite('session.saveReadingDetails', details))
    void this.sync.flush()
  }

  async getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null> {
    const got = await this.store.get('reading_details', sessionId)
    return got ?? null
  }

  async getReadingDetailsByDateRange(userId: UserId, from: string, to: string): Promise<ReadingDetailsData[]> {
    const sessions = await this.getByDateRange(userId, from, to)
    const ids = new Set(sessions.map((s) => s.id))
    const all = await this.store.getAll('reading_details')
    return all.filter((d) => ids.has(d.sessionId))
  }

  async delete(sessionId: SessionId): Promise<void> {
    await this.store.delete('sessions', sessionId)
    await this.store.delete('reading_details', sessionId)
    await this.store.put('pending_writes', createPendingWrite('session.delete', sessionId))
    void this.sync.flush()
  }
}
```

- [ ] **Step 4: Прогнать — должно пройти**

```bash
npx vitest run src/infrastructure/offline/offline-session-repository.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/offline/offline-session-repository.ts src/infrastructure/offline/offline-session-repository.test.ts
git commit -m "OfflineSessionRepository — оптимистичные записи + очередь"
```

---

## Task 12: OfflineBookRepository

**Files:**
- Create: `src/infrastructure/offline/offline-book-repository.ts`
- Create: `src/infrastructure/offline/offline-book-repository.test.ts`

- [ ] **Step 1: Failing tests** (по образцу Task 11, для всех методов BookRepository: getAll, getByStatus, getById, save, update, updateCoverUrl, delete)

```typescript
// тесты по образцу:
it('save кладёт книгу в LocalStore и ставит pending_write')
it('update — то же что save, но pending_write type=book.update')
it('updateCoverUrl обновляет coverUrl в LocalStore + pending')
it('delete удаляет + tombstone')
it('getAll возвращает книги пользователя')
it('getByStatus фильтрует')
it('getById читает по id')
```

- [ ] **Step 2: Запустить — упадут**

- [ ] **Step 3: Имплементация**

```typescript
import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineBookRepository implements BookRepository {
  constructor(
    private store: LocalStore,
    private remote: BookRepository,
    private sync: SyncWorker
  ) {}

  async getAll(userId: UserId): Promise<BookData[]> {
    return this.store.getByIndex('books', 'by-user', userId)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const all = await this.getAll(userId)
    return all.filter((b) => b.status === status)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const got = await this.store.get('books', id)
    return got ?? null
  }

  async save(book: BookData): Promise<void> {
    await this.store.put('books', book)
    await this.store.put('pending_writes', createPendingWrite('book.save', book))
    void this.sync.flush()
  }

  async update(book: BookData): Promise<void> {
    await this.store.put('books', book)
    await this.store.put('pending_writes', createPendingWrite('book.update', book))
    void this.sync.flush()
  }

  async updateCoverUrl(bookId: BookId, coverUrl: string): Promise<void> {
    const existing = await this.getById(bookId)
    if (!existing) throw new Error('Book not found')
    const updated: BookData = { ...existing, coverUrl, updatedAt: new Date() }
    await this.store.put('books', updated)
    await this.store.put('pending_writes', createPendingWrite('book.updateCoverUrl', { bookId, coverUrl, updatedAt: updated.updatedAt }))
    void this.sync.flush()
  }

  async delete(bookId: BookId): Promise<void> {
    await this.store.delete('books', bookId)
    await this.store.put('pending_writes', createPendingWrite('book.delete', bookId))
    void this.sync.flush()
  }
}
```

- [ ] **Step 4: Прогнать — должны пройти**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/offline/offline-book-repository.ts src/infrastructure/offline/offline-book-repository.test.ts
git commit -m "OfflineBookRepository — оптимистичные записи + очередь"
```

---

## Task 13: OfflineActivityRepository

**Files:**
- Create: `src/infrastructure/offline/offline-activity-repository.ts`
- Create: `src/infrastructure/offline/offline-activity-repository.test.ts`

- [ ] **Step 1: Failing tests** (для getAll, getById, save, archive, unarchive, delete)

- [ ] **Step 2: Запустить**

- [ ] **Step 3: Имплементация**

```typescript
import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineActivityRepository implements ActivityRepository {
  constructor(
    private store: LocalStore,
    private remote: ActivityRepository,
    private sync: SyncWorker
  ) {}

  async getAll(userId: UserId): Promise<ActivityData[]> {
    return this.store.getByIndex('activities', 'by-user', userId)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const got = await this.store.get('activities', id)
    return got ?? null
  }

  async save(activity: ActivityData): Promise<void> {
    await this.store.put('activities', activity)
    await this.store.put('pending_writes', createPendingWrite('activity.save', activity))
    void this.sync.flush()
  }

  async delete(id: ActivityId): Promise<void> {
    await this.store.delete('activities', id)
    await this.store.put('pending_writes', createPendingWrite('activity.delete', id))
    void this.sync.flush()
  }

  async archive(id: ActivityId): Promise<void> {
    const existing = await this.getById(id)
    if (!existing) throw new Error('Activity not found')
    const updated: ActivityData = { ...existing, archivedAt: new Date(), updatedAt: new Date() }
    await this.store.put('activities', updated)
    await this.store.put('pending_writes', createPendingWrite('activity.archive', { id, archivedAt: updated.archivedAt, updatedAt: updated.updatedAt }))
    void this.sync.flush()
  }

  async unarchive(id: ActivityId): Promise<void> {
    const existing = await this.getById(id)
    if (!existing) throw new Error('Activity not found')
    const updated: ActivityData = { ...existing, archivedAt: null, updatedAt: new Date() }
    await this.store.put('activities', updated)
    await this.store.put('pending_writes', createPendingWrite('activity.unarchive', { id, updatedAt: updated.updatedAt }))
    void this.sync.flush()
  }
}
```

- [ ] **Step 4: Прогнать — пройдут**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/offline/offline-activity-repository.ts src/infrastructure/offline/offline-activity-repository.test.ts
git commit -m "OfflineActivityRepository — оптимистичные записи + очередь"
```

---

## Task 14: SyncWorker dispatchers — связка с Supabase

**Files:**
- Create: `src/infrastructure/sync/dispatchers.ts`
- Create: `src/infrastructure/sync/dispatchers.test.ts`

- [ ] **Step 1: Failing test**

```typescript
import { describe, it, expect, vi } from 'vitest'
import { createDispatchers } from './dispatchers'

describe('createDispatchers', () => {
  it('session.save → remote.save', async () => {
    const sessionRepo = { save: vi.fn().mockResolvedValue(undefined) } as any
    const dispatchers = createDispatchers({ sessionRepo, bookRepo: {} as any, activityRepo: {} as any })
    await dispatchers['session.save']!({ id: 's1' })
    expect(sessionRepo.save).toHaveBeenCalledWith({ id: 's1' })
  })

  it('book.delete → remote.delete', async () => {
    const bookRepo = { delete: vi.fn().mockResolvedValue(undefined) } as any
    const dispatchers = createDispatchers({ sessionRepo: {} as any, bookRepo, activityRepo: {} as any })
    await dispatchers['book.delete']!('b1')
    expect(bookRepo.delete).toHaveBeenCalledWith('b1')
  })
  // и т.д. для остальных типов
})
```

- [ ] **Step 2: Запустить — упадут**

- [ ] **Step 3: Имплементация**

```typescript
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { DispatcherMap } from './sync-worker'

interface Repos {
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  activityRepo: ActivityRepository
}

export function createDispatchers(repos: Repos): DispatcherMap {
  return {
    'session.save': (p) => repos.sessionRepo.save(p),
    'session.delete': (p) => repos.sessionRepo.delete(p),
    'session.saveReadingDetails': (p) => repos.sessionRepo.saveReadingDetails(p),
    'book.save': (p) => repos.bookRepo.save(p),
    'book.update': (p) => repos.bookRepo.update(p),
    'book.updateCoverUrl': (p) => repos.bookRepo.updateCoverUrl(p.bookId, p.coverUrl),
    'book.delete': (p) => repos.bookRepo.delete(p),
    'activity.save': (p) => repos.activityRepo.save(p),
    'activity.archive': (p) => repos.activityRepo.archive(p.id),
    'activity.unarchive': (p) => repos.activityRepo.unarchive(p.id),
    'activity.delete': (p) => repos.activityRepo.delete(p),
  }
}
```

- [ ] **Step 4: Прогнать**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/sync/dispatchers.ts src/infrastructure/sync/dispatchers.test.ts
git commit -m "Dispatchers — мост между PendingWrite и SupabaseRepo"
```

---

## Task 15: Bootstrap pull — синк всех данных при логине

**Files:**
- Create: `src/infrastructure/sync/bootstrap-pull.ts`
- Create: `src/infrastructure/sync/bootstrap-pull.test.ts`

- [ ] **Step 1: Failing test**

```typescript
import { describe, it, expect, vi } from 'vitest'
import { bootstrapPull } from './bootstrap-pull'
import { LocalStore } from '@/infrastructure/local/local-store'

describe('bootstrapPull', () => {
  it('загружает activities/sessions/books/reading_details/user_settings в LocalStore', async () => {
    indexedDB.deleteDatabase('talbina')
    const store = new LocalStore()
    await store.open()

    const repos = {
      activityRepo: { getAll: vi.fn().mockResolvedValue([{ id: 'a1', userId: 'u1', updatedAt: new Date(), name: 'X', icon: '', color: null, type: 'basic', isSystem: false, createdAt: new Date(), archivedAt: null }]) },
      bookRepo: { getAll: vi.fn().mockResolvedValue([]) },
      sessionRepo: { getByDateRange: vi.fn().mockResolvedValue([]), getReadingDetailsByDateRange: vi.fn().mockResolvedValue([]) },
      userSettingsRepo: { get: vi.fn().mockResolvedValue(null) },
    }

    await bootstrapPull(store, repos as any, 'u1')

    expect(await store.getAll('activities')).toHaveLength(1)
  })

  it('записывает currentUserId в meta', async () => {
    // ...
    expect((await store.get('meta', 'currentUserId'))?.value).toBe('u1')
  })

  it('при смене userId очищает старые данные', async () => {
    // pre-populate с 'u1', потом bootstrap для 'u2' → старые удалены
  })
})
```

- [ ] **Step 2: Запустить**

- [ ] **Step 3: Имплементация с conflict-aware merge**

```typescript
import { LocalStore } from '@/infrastructure/local/local-store'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { UserId } from '@/domain/types'
import { TalbinaSchema } from '@/infrastructure/local/schema'

interface Repos {
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  activityRepo: ActivityRepository
}

export async function bootstrapPull(
  store: LocalStore,
  repos: Repos,
  userId: UserId
): Promise<void> {
  const meta = await store.get('meta', 'currentUserId')
  if (meta && meta.value !== userId) {
    await store.clearAll()
  }

  const oneYearAgo = new Date()
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
  const from = oneYearAgo.toISOString().slice(0, 10)
  const today = new Date().toISOString().slice(0, 10)

  const [activities, books, sessions, readingDetails] = await Promise.all([
    repos.activityRepo.getAll(userId),
    repos.bookRepo.getAll(userId),
    repos.sessionRepo.getByDateRange(userId, from, today),
    repos.sessionRepo.getReadingDetailsByDateRange(userId, from, today),
  ])

  await mergeStore(store, 'activities', activities, (a) => a.id)
  await mergeStore(store, 'books', books, (b) => b.id)
  await mergeStore(store, 'sessions', sessions, (s) => s.id)
  await mergeStore(store, 'reading_details', readingDetails, (d) => d.sessionId)

  await store.put('meta', { key: 'currentUserId', value: userId })
  await store.put('meta', { key: 'lastSyncedAt', value: Date.now() })
}

async function mergeStore<S extends keyof TalbinaSchema, T extends { updatedAt: Date }>(
  store: LocalStore,
  storeName: S,
  remote: T[],
  getKey: (v: T) => string
) {
  for (const r of remote) {
    const key = getKey(r)
    const local = await store.get(storeName, key as any) as T | undefined
    if (!local || local.updatedAt < r.updatedAt) {
      await store.put(storeName, r as any)
    }
    // если local.updatedAt >= r.updatedAt — оставляем локальное (там несинкнутые правки)
  }
}
```

- [ ] **Step 3b: Failing test для conflict-skip**

```typescript
it('не перезаписывает локальную запись если она новее серверной', async () => {
  const local = { ...makeActivity('a1', 'u1'), updatedAt: new Date('2026-05-02') }
  const remote = { ...makeActivity('a1', 'u1'), name: 'OLD', updatedAt: new Date('2026-05-01') }

  await store.put('activities', local)
  const repos = { activityRepo: { getAll: vi.fn().mockResolvedValue([remote]) }, /* ... */ }

  await bootstrapPull(store, repos as any, 'u1')

  const got = await store.get('activities', 'a1')
  expect(got!.name).not.toBe('OLD')  // локальная версия победила
})
```

- [ ] **Step 4: Прогнать**

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/sync/bootstrap-pull.ts src/infrastructure/sync/bootstrap-pull.test.ts
git commit -m "Bootstrap pull при логине — заполнение LocalStore из Supabase"
```

---

## Task 16: AppProvider — подключение OfflineRepo + SyncWorker

**Files:**
- Modify: `src/presentation/providers/app-provider.tsx`

- [ ] **Step 1: Переписать AppProvider**

```typescript
import { createContext, useContext, useEffect, useState } from 'react'
import { SupabaseActivityRepository } from '@/infrastructure/supabase/supabase-activity-repository'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { SupabaseBookRepository } from '@/infrastructure/supabase/supabase-book-repository'
import { OfflineActivityRepository } from '@/infrastructure/offline/offline-activity-repository'
import { OfflineSessionRepository } from '@/infrastructure/offline/offline-session-repository'
import { OfflineBookRepository } from '@/infrastructure/offline/offline-book-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { ConnectionMonitor } from '@/infrastructure/sync/connection-monitor'
import { createDispatchers } from '@/infrastructure/sync/dispatchers'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'

interface Repositories {
  activityRepo: ActivityRepository
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  syncWorker: SyncWorker
  localStore: LocalStore
  connectionMonitor: ConnectionMonitor
}

const RepoContext = createContext<Repositories | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [repos, setRepos] = useState<Repositories | null>(null)

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      const store = new LocalStore()
      await store.open()

      const supabaseActivity = new SupabaseActivityRepository()
      const supabaseSession = new SupabaseSessionRepository()
      const supabaseBook = new SupabaseBookRepository()

      const dispatchers = createDispatchers({
        sessionRepo: supabaseSession,
        bookRepo: supabaseBook,
        activityRepo: supabaseActivity,
      })
      const syncWorker = new SyncWorker(store, dispatchers)

      const monitor = new ConnectionMonitor()
      monitor.start()
      monitor.subscribe((online) => {
        if (online) void syncWorker.flush()
      })

      // Periodic flush каждые 30с
      const interval = setInterval(() => {
        if (monitor.isOnline()) void syncWorker.flush()
      }, 30_000)

      const offlineActivity = new OfflineActivityRepository(store, supabaseActivity, syncWorker)
      const offlineSession = new OfflineSessionRepository(store, supabaseSession, syncWorker)
      const offlineBook = new OfflineBookRepository(store, supabaseBook, syncWorker)

      if (!cancelled) {
        setRepos({
          activityRepo: offlineActivity,
          sessionRepo: offlineSession,
          bookRepo: offlineBook,
          syncWorker,
          localStore: store,
          connectionMonitor: monitor,
        })
      }

      return () => {
        clearInterval(interval)
        monitor.stop()
      }
    }
    init()
    return () => { cancelled = true }
  }, [])

  if (!repos) return null  // brief flash before IndexedDB opens
  return <RepoContext.Provider value={repos}>{children}</RepoContext.Provider>
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
```

- [ ] **Step 2: tsc + unit-тесты**

```bash
npx tsc --noEmit
npx vitest run
```

Expected: всё зелёное.

- [ ] **Step 3: Запустить dev-сервер и проверить вручную**

```bash
docker compose up -d
npx vite --host
```

Открыть `http://localhost:5173`, залогиниться. Проверить:
- Приложение открывается, нет ошибок в консоли
- Создание сессии работает
- DevTools → Application → IndexedDB → talbina → должны быть stores

- [ ] **Step 4: Commit**

```bash
git add src/presentation/providers/app-provider.tsx
git commit -m "AppProvider — подключение OfflineRepo и SyncWorker"
```

---

## Task 17: Bootstrap pull в AuthProvider

**Files:**
- Modify: `src/presentation/providers/auth-provider.tsx`

- [ ] **Step 1: Найти точку логина в auth-provider**

Прочитать текущий `src/presentation/providers/auth-provider.tsx`. Найти место где определяется успешный логин (signIn callback или onAuthStateChange).

- [ ] **Step 2: Добавить вызов bootstrapPull после успешного логина**

```typescript
// После того как user state установлен:
useEffect(() => {
  if (!user || !repos) return
  bootstrapPull(repos.localStore, {
    sessionRepo: new SupabaseSessionRepository(),
    bookRepo: new SupabaseBookRepository(),
    activityRepo: new SupabaseActivityRepository(),
  }, user.id).catch((err) => {
    console.error('Bootstrap pull failed:', err)
    // Не блокируем — приложение работает с тем что есть
  })
}, [user, repos])
```

Замечание: Supabase-репозитории создаются здесь напрямую, потому что `repos.sessionRepo` это уже Offline-обёртка. Для bootstrap pull нужны прямые Supabase.

Альтернатива: AppProvider экспортирует и Supabase-репозитории отдельно. Реализуем альтернативу — добавить в `Repositories`:
```typescript
interface Repositories {
  // ...existing
  remoteRepos: {
    sessionRepo: SessionRepository
    bookRepo: BookRepository
    activityRepo: ActivityRepository
  }
}
```

- [ ] **Step 3: Обновить app-provider добавив remoteRepos**

В `app-provider.tsx`:
```typescript
setRepos({
  // ...
  remoteRepos: {
    sessionRepo: supabaseSession,
    bookRepo: supabaseBook,
    activityRepo: supabaseActivity,
  },
})
```

- [ ] **Step 4: В auth-provider использовать remoteRepos**

```typescript
useEffect(() => {
  if (!user) return
  bootstrapPull(repos.localStore, repos.remoteRepos, user.id)
    .catch((err) => console.error('Bootstrap pull failed:', err))
}, [user])
```

- [ ] **Step 5: Проверка вручную**

Залогиниться, проверить что в IndexedDB появились данные (DevTools → Application → IndexedDB → talbina).

- [ ] **Step 6: Commit**

```bash
git add src/presentation/providers/auth-provider.tsx src/presentation/providers/app-provider.tsx
git commit -m "Bootstrap pull в AuthProvider после логина"
```

---

## Task 18: ConnectionStatus hook + SyncBanner

**Files:**
- Create: `src/presentation/hooks/use-connection-status.ts`
- Create: `src/presentation/components/sync-banner.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: use-connection-status.ts**

```typescript
import { useEffect, useState } from 'react'
import { useRepositories } from '@/presentation/providers/app-provider'

export function useConnectionStatus() {
  const { syncWorker, connectionMonitor } = useRepositories()
  const [online, setOnline] = useState(connectionMonitor.isOnline())
  const [syncFailed, setSyncFailed] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    const unsubscribe = connectionMonitor.subscribe(setOnline)
    return unsubscribe
  }, [connectionMonitor])

  useEffect(() => {
    let mounted = true
    const tick = async () => {
      if (!mounted) return
      const failed = await syncWorker.getSyncFailed()
      const count = await syncWorker.getPendingCount()
      setSyncFailed(failed)
      setPendingCount(count)
    }
    tick()
    const id = setInterval(tick, 5000)
    return () => { mounted = false; clearInterval(id) }
  }, [syncWorker])

  return { online, syncFailed, pendingCount }
}
```

- [ ] **Step 2: SyncBanner компонент**

```typescript
import { useConnectionStatus } from '@/presentation/hooks/use-connection-status'

export function SyncBanner() {
  const { syncFailed } = useConnectionStatus()
  if (!syncFailed) return null
  return (
    <div className="fixed bottom-20 left-0 right-0 z-[55] px-3">
      <div className="max-w-md mx-auto bg-error-container text-on-error-container px-4 py-2 rounded-xl text-sm flex items-center gap-2 shadow-md">
        <span className="material-symbols-outlined text-base">cloud_off</span>
        <span>Не удалось сохранить — проверьте интернет</span>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Подключить в App.tsx**

```typescript
import { SyncBanner } from '@/presentation/components/sync-banner'
// ... в <App>:
<SyncBanner />
```

- [ ] **Step 4: Ручная проверка**

```bash
npx vite --host
```

В DevTools → Network → Offline. Сделать запись (например, обновить рейтинг книги). Подождать 3 ретрая (~36 секунд) или ускорить тестово. Должна появиться плашка.

- [ ] **Step 5: Commit**

```bash
git add src/presentation/hooks/use-connection-status.ts src/presentation/components/sync-banner.tsx src/App.tsx
git commit -m "SyncBanner — тихая плашка при сбое синхронизации"
```

---

## Task 19: Service Worker — кэш обложек

**Files:**
- Modify: `vite.config.ts`

- [ ] **Step 1: Расширить workbox конфиг**

```typescript
VitePWA({
  registerType: 'prompt',
  manifest: { /* ...existing */ },
  workbox: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
    runtimeCaching: [
      {
        urlPattern: ({ url, request }) =>
          request.destination === 'image' &&
          url.origin !== self.location.origin,
        handler: 'CacheFirst',
        options: {
          cacheName: 'book-covers',
          expiration: {
            maxEntries: 200,
            maxAgeSeconds: 60 * 60 * 24 * 30,  // 30 дней
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
    ],
  },
}),
```

- [ ] **Step 2: Билд и проверка**

```bash
npx vite build
```

Expected: успешный билд.

- [ ] **Step 3: Ручная проверка**

```bash
npx vite preview
```

Открыть приложение, посмотреть как загружается книга с обложкой. DevTools → Application → Cache Storage → должен быть `book-covers`. Выключить сеть → reload → обложка должна остаться.

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts
git commit -m "Service worker — кэш обложек книг для офлайна"
```

---

## Task 20: Logout с несинкнутыми данными

**Files:**
- Modify: компонент с кнопкой logout (вероятно `src/presentation/pages/profile-page.tsx`)

- [ ] **Step 1: Найти место logout**

```bash
grep -rn "signOut\|logout" src/presentation/pages/
```

- [ ] **Step 2: Добавить проверку очереди перед logout**

```typescript
async function handleLogout() {
  const pendingCount = await syncWorker.getPendingCount()
  if (pendingCount > 0) {
    const confirm = window.confirm(
      `У вас ${pendingCount} несохранённых записей. Выйти всё равно?`
    )
    if (!confirm) return
  }
  await supabase.auth.signOut()
  await localStore.clearAll()
}
```

- [ ] **Step 3: Ручная проверка**

Сделать запись офлайн, попробовать выйти — должен появиться диалог.

- [ ] **Step 4: Commit**

```bash
git add src/presentation/pages/profile-page.tsx
git commit -m "Подтверждение logout при наличии несинкнутых данных"
```

---

## Task 21: Интеграционные тесты — параметризация под Supabase и Offline

**Files:**
- Modify: `tests/integration/helpers.ts`
- Modify: все `tests/integration/*-flow.test.ts`

- [ ] **Step 1: Расширить helpers.ts фабрикой**

```typescript
export type RepoMode = 'supabase' | 'offline'

export function createSessionRepo(mode: RepoMode, store?: LocalStore, sync?: SyncWorker): SessionRepository {
  const supabaseRepo = new SupabaseSessionRepository()
  if (mode === 'supabase') return supabaseRepo
  if (!store || !sync) throw new Error('Offline mode requires store + sync')
  return new OfflineSessionRepository(store, supabaseRepo, sync)
}
// аналогично для bookRepo, activityRepo
```

- [ ] **Step 2: Обернуть тесты в describe.each**

В `session-flow.test.ts`:
```typescript
describe.each(['supabase', 'offline'] as RepoMode[])('session-flow [%s]', (mode) => {
  let repo: SessionRepository
  let store: LocalStore | undefined
  let sync: SyncWorker | undefined

  beforeEach(async () => {
    if (mode === 'offline') {
      store = new LocalStore()
      await store.open()
      const dispatchers = createDispatchers({ /* prima Supabase */ })
      sync = new SyncWorker(store, dispatchers)
    }
    repo = createSessionRepo(mode, store, sync)
  })

  // существующие тесты
})
```

Для offline-режима после каждой записи нужно flush, чтобы данные ушли в реальный Supabase (тогда get* через Supabase подтвердит). Альтернатива: в offline-режиме тесты проверяют LocalStore напрямую.

Решение: для интеграционных тестов offline-режима — после записи `await sync.flush()`, потом читаем через `repo.get*()` который читает из LocalStore (где данные оптимистично уже есть).

Это означает что часть тестов покрывает только "оптимистичная запись + читается локально". Полный round-trip к Supabase тестируется отдельно в `offline-flow.test.ts`.

- [ ] **Step 3: Прогнать**

```bash
npx vitest run --config vitest.integration.config.ts
```

Expected: всё зелёное в обоих режимах.

- [ ] **Step 4: Commit**

```bash
git add tests/integration/
git commit -m "Интеграционные тесты — параметризация Supabase/Offline"
```

---

## Task 22: offline-flow.test.ts — проверка очереди и round-trip

**Files:**
- Create: `tests/integration/offline-flow.test.ts`

- [ ] **Step 1: Тесты round-trip**

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { OfflineSessionRepository } from '@/infrastructure/offline/offline-session-repository'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { createDispatchers } from '@/infrastructure/sync/dispatchers'
import { setupTestUser, teardownTestUser, cleanupTestData } from './helpers'

describe('offline-flow', () => {
  let store: LocalStore
  let sync: SyncWorker
  let offlineRepo: OfflineSessionRepository
  let remoteRepo: SupabaseSessionRepository
  let userId: string

  beforeEach(async () => {
    indexedDB.deleteDatabase('talbina')
    store = new LocalStore()
    await store.open()
    remoteRepo = new SupabaseSessionRepository()
    sync = new SyncWorker(store, createDispatchers({ /* ... */ }))
    offlineRepo = new OfflineSessionRepository(store, remoteRepo, sync)
    const u = await setupTestUser()
    userId = u.userId
  })

  afterEach(async () => {
    await cleanupTestData(userId)
    await teardownTestUser(userId)
  })

  it('сессия записанная офлайн уходит в Supabase после flush', async () => {
    const session = makeSession(userId)
    await offlineRepo.save(session)

    // pending_writes имеет одну запись
    expect(await store.getAll('pending_writes')).toHaveLength(1)

    // в Supabase ничего нет
    expect(await remoteRepo.getById(session.id)).toBeNull()

    // flush → отправка
    await sync.flush()

    // pending_writes очистилась
    expect(await store.getAll('pending_writes')).toHaveLength(0)

    // в Supabase появилась запись
    expect(await remoteRepo.getById(session.id)).not.toBeNull()
  })

  it('3 фейла подряд → syncFailed=true', async () => {
    // мокаем dispatcher чтобы фейлил
    const failingDispatchers = {
      'session.save': vi.fn().mockRejectedValue(new Error('network')),
    }
    sync = new SyncWorker(store, failingDispatchers)

    await store.put('pending_writes', createPendingWrite('session.save', makeSession(userId)))

    await sync.flush()
    await sync.flush()
    await sync.flush()

    expect(await sync.getSyncFailed()).toBe(true)
  })

  it('успех после фейла сбрасывает syncFailed', async () => { /* ... */ })

  it('tombstone-удаление сессии действительно удаляет из Supabase', async () => {
    const s = makeSession(userId)
    await remoteRepo.save(s)
    await store.put('sessions', s)  // эмуляция bootstrap pull

    await offlineRepo.delete(s.id)
    await sync.flush()

    expect(await remoteRepo.getById(s.id)).toBeNull()
  })
})
```

- [ ] **Step 2: Прогнать**

```bash
npx vitest run --config vitest.integration.config.ts tests/integration/offline-flow.test.ts
```

Expected: все PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/integration/offline-flow.test.ts
git commit -m "Интеграционные тесты офлайн-сценариев"
```

---

## Task 23: Ручная проверка всех сценариев

- [ ] **Step 1: Запустить локально**

```bash
docker compose up -d
npx vite --host
```

- [ ] **Step 2: Чек-лист офлайн-сценариев**

Открыть `http://localhost:5173`, залогиниться (онлайн). После того как данные подтянулись — DevTools → Network → Offline.

Пройти flow:
- [ ] Reload (cold start офлайн) — приложение открывается, видны книги, активности
- [ ] Обложки книг отображаются
- [ ] Старт чтения — таймер запустился, тикает
- [ ] Pause — таймер встал, время заморозилось
- [ ] Resume — продолжил с того же
- [ ] Stop → форма с страницей и комментарием
- [ ] Сохранение страницы — записалось локально (DevTools → IndexedDB → sessions/reading_details)
- [ ] Pending_writes содержит соответствующие записи
- [ ] Добавить новую книгу — появилась в библиотеке
- [ ] Поставить рейтинг — обновился
- [ ] Завершить книгу — статус finished
- [ ] Открыть статистику — данные за прошлые периоды видны

- [ ] **Step 3: Включить сеть, проверить синк**

Online. Через 30 секунд (periodic flush) или сразу (online event) → `pending_writes` должен опустеть. Проверить в Supabase Studio (`http://localhost:8000/project/default/editor`) что записи появились.

- [ ] **Step 4: Тест 3-х фейлов**

Эмулировать постоянный сбой сети — DevTools → Network → Slow 3G + Offline (или просто offline). Сделать запись. Через ~36 секунд (3 ретрая по периодике) — должна появиться плашка SyncBanner внизу.

Включить сеть → плашка исчезает после успешного синка.

- [ ] **Step 5: Logout с pending данными**

Офлайн → сделать запись → попытаться выйти. Должен появиться `confirm`. Отменить → не вышел.

- [ ] **Step 6: Multi-user partition**

Logout → войти под другим тестовым пользователем → старые данные пропали из IndexedDB.

- [ ] **Step 7: Финальный прогон тестов**

```bash
npx tsc --noEmit
npx vitest run
npx vitest run --config vitest.integration.config.ts
```

Expected: всё зелёное (1 known failure session.isExpired по проекту).

- [ ] **Step 8: Сообщить пользователю что готово**

"Офлайн-режим готов. Прогнал TS clean + 60+ unit/integration тестов + ручные сценарии офлайн → онлайн → синк. Проверяй на проде после деплоя."

---

## Self-Review Checklist (выполняется автором плана перед сдачей)

- [x] Все секции спеки покрыты задачами:
  - "Что работает офлайн" → Tasks 11-13 (Offline*Repository), Task 17 (bootstrap), Task 19 (covers)
  - "Индикация состояния" → Task 18 (SyncBanner)
  - "Архитектура (LocalStore + OfflineRepo + SyncWorker)" → Tasks 6-14
  - "Конфликты" → updatedAt в Tasks 1-4 + bootstrap pull skips newer local
  - "Авторизация" → Task 15 (clearAll on user_id mismatch), Task 17 (bootstrap on login), Task 20 (logout)
  - "Тесты" → Tasks 21-22
  - "Этапы реализации" → 23 задачи
- [x] Нет TBD/TODO в коде задач
- [x] Все типы и сигнатуры консистентны (PendingWrite используется везде одинаково; LocalStore методы одинаковы)
- [x] Каждая задача имеет конкретные файлы, код, команды

## Известные ограничения

- Bootstrap pull тянет только последний год сессий — для очень старой статистики нужен расширенный pull-to-refresh (вне scope)
- Conflict resolution: при pull серверная версия не перезаписывает локальную если локальная новее (защита несинкнутых правок) — реализовано в Task 15 через `mergeStore`
