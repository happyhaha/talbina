# Talbina Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a PWA productivity tracker with time tracking, reading session support, streaks, and offline-first sync with Supabase.

**Architecture:** DDD with four layers — domain (pure TS), application (use cases), infrastructure (Supabase, IndexedDB, sync), presentation (React). Domain has zero dependencies. Infrastructure implements domain interfaces.

**Tech Stack:** React 19, TypeScript (strict), Vite, Vitest, vite-plugin-pwa, Supabase (Auth + PostgreSQL), Dexie.js (IndexedDB wrapper), React Router, Recharts (charts)

**Local Development:** All development runs inside Docker containers. Nothing is installed on the host machine except Docker itself.

**⚠️ IMPORTANT for all tasks:** All npm/npx commands must run inside the app container:
```bash
docker compose exec app <command>
# Example: docker compose exec app npx vitest run
# Example: docker compose exec app npm install some-package
```
File creation/editing is done on the host (files are volume-mounted). Only npm/npx/node commands go through Docker.

---

## Task 0: Docker Development Environment

**Files:**
- Create: `docker-compose.yml`, `Dockerfile.dev`, `.env`, `.env.example`

- [ ] **Step 1: Create `Dockerfile.dev`**

```dockerfile
FROM node:22-alpine

WORKDIR /app

# Vite dev server port
EXPOSE 5173

CMD ["sh", "-c", "npm install && npm run dev -- --host 0.0.0.0"]
```

- [ ] **Step 2: Create `docker-compose.yml`**

```yaml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.dev
    ports:
      - "5173:5173"
    volumes:
      - .:/app
      - node_modules:/app/node_modules
    environment:
      - VITE_SUPABASE_URL=http://localhost:8000
      - VITE_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
    depends_on:
      supabase-db:
        condition: service_healthy

  supabase-db:
    image: supabase/postgres:15.6.1.145
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: talbina
    volumes:
      - supabase-db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  supabase-auth:
    image: supabase/gotrue:v2.158.1
    ports:
      - "9999:9999"
    environment:
      GOTRUE_API_HOST: 0.0.0.0
      GOTRUE_API_PORT: 9999
      API_EXTERNAL_URL: http://localhost:8000
      GOTRUE_DB_DRIVER: postgres
      GOTRUE_DB_DATABASE_URL: postgres://postgres:postgres@supabase-db:5432/talbina?sslmode=disable
      GOTRUE_SITE_URL: http://localhost:5173
      GOTRUE_JWT_SECRET: super-secret-jwt-token-for-local-dev-minimum-32-chars
      GOTRUE_JWT_EXP: 3600
      GOTRUE_DISABLE_SIGNUP: "false"
      GOTRUE_EXTERNAL_EMAIL_ENABLED: "true"
      GOTRUE_MAILER_AUTOCONFIRM: "true"
    depends_on:
      supabase-db:
        condition: service_healthy

  supabase-rest:
    image: postgrest/postgrest:v12.2.3
    ports:
      - "3000:3000"
    environment:
      PGRST_DB_URI: postgres://postgres:postgres@supabase-db:5432/talbina
      PGRST_DB_SCHEMAS: public
      PGRST_DB_ANON_ROLE: anon
      PGRST_JWT_SECRET: super-secret-jwt-token-for-local-dev-minimum-32-chars
    depends_on:
      supabase-db:
        condition: service_healthy

  supabase-kong:
    image: kong:3.5
    ports:
      - "8000:8000"
    environment:
      KONG_DATABASE: "off"
      KONG_DECLARATIVE_CONFIG: /etc/kong/kong.yml
      KONG_DNS_ORDER: LAST,A,CNAME
      KONG_PLUGINS: request-transformer,cors,key-auth,acl
    volumes:
      - ./docker/kong.yml:/etc/kong/kong.yml:ro
    depends_on:
      - supabase-auth
      - supabase-rest

volumes:
  node_modules:
  supabase-db-data:
```

- [ ] **Step 3: Create Kong config `docker/kong.yml`**

```yaml
_format_version: "2.1"

services:
  - name: auth-v1
    url: http://supabase-auth:9999
    routes:
      - name: auth-v1-route
        strip_path: true
        paths:
          - /auth/v1/
    plugins:
      - name: cors

  - name: rest-v1
    url: http://supabase-rest:3000
    routes:
      - name: rest-v1-route
        strip_path: true
        paths:
          - /rest/v1/
    plugins:
      - name: cors
      - name: key-auth
        config:
          hide_credentials: false
          key_names:
            - apikey

consumers:
  - username: anon
    keyauth_credentials:
      - key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlLWxvY2FsIiwiaWF0IjoxNjk1MDAwMDAwLCJleHAiOjE4NTI4NTkyMDB9.dkBLybNbUL-MDEQPN3vT-5F0FPW1gyfWOlcR3EvKnQ0
```

- [ ] **Step 4: Create `.env.example` and `.env`**

`.env.example`:
```
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlLWxvY2FsIiwiaWF0IjoxNjk1MDAwMDAwLCJleHAiOjE4NTI4NTkyMDB9.dkBLybNbUL-MDEQPN3vT-5F0FPW1gyfWOlcR3EvKnQ0
```

Copy to `.env` with the same value (local dev key, not a secret).

- [ ] **Step 5: Update `.gitignore`**

Add:
```
.env
```

- [ ] **Step 6: Verify containers start**

```bash
docker compose up -d
```

Expected: all 5 services start. App container may fail initially (no package.json yet — that's OK, Task 1 will fix it).

Verify database:
```bash
docker compose exec supabase-db psql -U postgres -d talbina -c "SELECT 1"
```

Expected: returns 1.

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml Dockerfile.dev docker/ .env.example .gitignore
git commit -m "Добавить Docker окружение для локальной разработки"
```

---

## File Structure

```
src/
  domain/
    entities/
      activity.ts          — Activity entity (system vs custom, validation)
      session.ts           — Session entity (active/completed, auto-limit)
      book.ts              — Book entity (status transitions)
      reading-details.ts   — ReadingDetails value object
    services/
      streak-calculator.ts
      total-time-calculator.ts
      time-by-activity-calculator.ts
      daily-trend-calculator.ts
      average-session-calculator.ts
      period-comparison-calculator.ts
      reading-stats-calculator.ts
    types/
      index.ts             — all shared types and interfaces
    constants.ts           — AUTO_LIMIT_MS, system activity definitions

  application/
    usecases/
      start-timer.ts
      stop-timer.ts
      create-activity.ts
      add-system-activity.ts
      manage-book.ts
    ports/
      activity-repository.ts   — interface
      session-repository.ts    — interface
      book-repository.ts       — interface

  infrastructure/
    supabase/
      client.ts            — Supabase client init
      supabase-activity-repository.ts
      supabase-session-repository.ts
      supabase-book-repository.ts
    storage/
      db.ts                — Dexie database definition
      local-activity-repository.ts
      local-session-repository.ts
      local-book-repository.ts
    sync/
      sync-engine.ts       — offline ↔ cloud sync logic

  presentation/
    components/
      activity-card.tsx
      timer-display.tsx
      today-summary.tsx
      streak-badge.tsx
      reading-start-form.tsx
      reading-stop-form.tsx
      book-list.tsx
      stat-card.tsx
      daily-chart.tsx
    pages/
      login-page.tsx
      register-page.tsx
      onboarding-page.tsx
      home-page.tsx
      stats-page.tsx
      activity-stats-page.tsx
      reading-stats-page.tsx
      books-page.tsx
    hooks/
      use-timer.ts
      use-activities.ts
      use-sessions.ts
      use-books.ts
      use-stats.ts
      use-auth.ts
      use-sync.ts
    providers/
      app-provider.tsx     — composition root, DI
    app.tsx
    router.tsx
    main.tsx

tests/
  domain/
    entities/
      activity.test.ts
      session.test.ts
      book.test.ts
      reading-details.test.ts
    services/
      streak-calculator.test.ts
      total-time-calculator.test.ts
      time-by-activity-calculator.test.ts
      daily-trend-calculator.test.ts
      average-session-calculator.test.ts
      period-comparison-calculator.test.ts
      reading-stats-calculator.test.ts
  application/
    usecases/
      start-timer.test.ts
      stop-timer.test.ts
      create-activity.test.ts
      manage-book.test.ts
```

---

## Task 1: Project Scaffolding

**Prerequisites:** Task 0 completed, Docker containers running.

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/app.tsx`

**All npm/npx commands run inside the app container:** `docker compose exec app <command>`

- [ ] **Step 1: Scaffold Vite project**

```bash
docker compose exec app sh -c "npx create-vite@latest /tmp/vite-scaffold --template react-ts && cp -rn /tmp/vite-scaffold/* /tmp/vite-scaffold/.* /app/ 2>/dev/null; rm -rf /tmp/vite-scaffold"
```

This scaffolds into a temp dir then copies to /app (which is our project volume) without overwriting existing files.

- [ ] **Step 2: Install dependencies**

```bash
docker compose exec app npm install @supabase/supabase-js dexie dexie-react-hooks react-router-dom recharts
docker compose exec app npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 3: Configure Vitest in `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
  },
})
```

- [ ] **Step 4: Create test setup file `tests/setup.ts`**

```ts
import '@testing-library/jest-dom/vitest'
```

- [ ] **Step 5: Enable strict TypeScript in `tsconfig.json`**

Ensure `"strict": true` is set in compilerOptions. Add path alias:

```json
{
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

- [ ] **Step 6: Update `tsconfig.app.json` with paths**

Add the same `baseUrl` and `paths` to `tsconfig.app.json`.

- [ ] **Step 7: Create directory structure**

```bash
mkdir -p src/domain/{entities,services,types}
mkdir -p src/application/{usecases,ports}
mkdir -p src/infrastructure/{supabase,storage,sync}
mkdir -p src/presentation/{components,pages,hooks,providers}
mkdir -p tests/domain/{entities,services}
mkdir -p tests/application/usecases
```

- [ ] **Step 8: Verify setup**

```bash
docker compose exec app npx vitest run
```

Expected: 0 tests, no errors.

```bash
docker compose exec app npm run dev -- --host 0.0.0.0
```

Expected: dev server starts, accessible at http://localhost:5173.

- [ ] **Step 9: Update `.gitignore`**

Add:
```
.superpowers/
```

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "Инициализировать проект talbina: React + TypeScript + Vite"
```

---

## Task 2: Domain Types

**Files:**
- Create: `src/domain/types/index.ts`, `src/domain/constants.ts`

- [ ] **Step 1: Create shared types `src/domain/types/index.ts`**

```ts
export type ActivityType = 'basic' | 'reading'

export type ActivityId = string
export type SessionId = string
export type BookId = string
export type UserId = string

export interface ActivityData {
  id: ActivityId
  userId: UserId
  name: string
  icon: string
  type: ActivityType
  isSystem: boolean
  createdAt: Date
}

export interface SessionData {
  id: SessionId
  userId: UserId
  activityId: ActivityId
  startedAt: Date
  stoppedAt: Date | null
  durationMs: number | null
  date: string // YYYY-MM-DD
}

export interface ReadingDetailsData {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
}

export type BookStatus = 'reading' | 'finished'

export interface BookData {
  id: BookId
  userId: UserId
  title: string
  author: string | null
  status: BookStatus
  createdAt: Date
  finishedAt: Date | null
}

export interface DailyTrend {
  date: string
  totalMs: number
}

export interface ActivityTimeBreakdown {
  activityId: ActivityId
  activityName: string
  activityIcon: string
  totalMs: number
}

export interface StreakResult {
  activityId: ActivityId | null // null = across all activities
  currentStreak: number
  longestStreak: number
}

export interface PeriodComparison {
  currentPeriodMs: number
  previousPeriodMs: number
  differenceMs: number
  percentChange: number
}

export interface ReadingStats {
  totalTimeMs: number
  totalPages: number
  booksFinished: number
  booksInProgress: number
  avgPagesPerSession: number
}
```

- [ ] **Step 2: Create constants `src/domain/constants.ts`**

```ts
export const AUTO_LIMIT_MS = 3 * 60 * 60 * 1000 // 3 hours

export const SYSTEM_ACTIVITIES = [
  {
    name: 'Чтение',
    icon: '📖',
    type: 'reading' as const,
  },
] as const

export const SYSTEM_ACTIVITY_NAMES = SYSTEM_ACTIVITIES.map((a) => a.name)
```

- [ ] **Step 3: Commit**

```bash
git add src/domain/types/index.ts src/domain/constants.ts
git commit -m "Добавить доменные типы и константы"
```

---

## Task 3: Activity Entity

**Files:**
- Create: `src/domain/entities/activity.ts`, `tests/domain/entities/activity.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/entities/activity.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { createCustomActivity, createSystemActivity, isSystemActivityName } from '@/domain/entities/activity'

describe('Activity', () => {
  describe('createCustomActivity', () => {
    it('creates a basic activity with name and icon', () => {
      const activity = createCustomActivity({
        userId: 'user-1',
        name: 'Уборка',
        icon: '🧹',
      })

      expect(activity.name).toBe('Уборка')
      expect(activity.icon).toBe('🧹')
      expect(activity.type).toBe('basic')
      expect(activity.isSystem).toBe(false)
      expect(activity.userId).toBe('user-1')
      expect(activity.id).toBeDefined()
      expect(activity.createdAt).toBeInstanceOf(Date)
    })

    it('rejects names that match system activities', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: 'Чтение', icon: '📖' })
      ).toThrow('совпадает с системным')
    })

    it('rejects empty name', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: '', icon: '🧹' })
      ).toThrow('Название не может быть пустым')
    })

    it('rejects empty icon', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: 'Уборка', icon: '' })
      ).toThrow('Иконка не может быть пустой')
    })
  })

  describe('createSystemActivity', () => {
    it('creates a system reading activity', () => {
      const activity = createSystemActivity({
        userId: 'user-1',
        name: 'Чтение',
        icon: '📖',
        type: 'reading',
      })

      expect(activity.name).toBe('Чтение')
      expect(activity.type).toBe('reading')
      expect(activity.isSystem).toBe(true)
    })
  })

  describe('isSystemActivityName', () => {
    it('returns true for system activity names', () => {
      expect(isSystemActivityName('Чтение')).toBe(true)
    })

    it('returns false for custom names', () => {
      expect(isSystemActivityName('Уборка')).toBe(false)
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/domain/entities/activity.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/domain/entities/activity.ts`**

```ts
import { ActivityData, ActivityType, UserId } from '@/domain/types'
import { SYSTEM_ACTIVITY_NAMES } from '@/domain/constants'

export function isSystemActivityName(name: string): boolean {
  return SYSTEM_ACTIVITY_NAMES.includes(name)
}

interface CreateCustomActivityInput {
  userId: UserId
  name: string
  icon: string
}

export function createCustomActivity(input: CreateCustomActivityInput): ActivityData {
  if (!input.name.trim()) {
    throw new Error('Название не может быть пустым')
  }
  if (!input.icon.trim()) {
    throw new Error('Иконка не может быть пустой')
  }
  if (isSystemActivityName(input.name)) {
    throw new Error(`Название "${input.name}" совпадает с системным занятием`)
  }

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name.trim(),
    icon: input.icon.trim(),
    type: 'basic',
    isSystem: false,
    createdAt: new Date(),
  }
}

interface CreateSystemActivityInput {
  userId: UserId
  name: string
  icon: string
  type: ActivityType
}

export function createSystemActivity(input: CreateSystemActivityInput): ActivityData {
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name,
    icon: input.icon,
    type: input.type,
    isSystem: true,
    createdAt: new Date(),
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/domain/entities/activity.test.ts
```

Expected: all 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/entities/activity.ts tests/domain/entities/activity.test.ts
git commit -m "Добавить сущность Activity с валидацией"
```

---

## Task 4: Session Entity

**Files:**
- Create: `src/domain/entities/session.ts`, `tests/domain/entities/session.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/entities/session.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createSession, stopSession, getElapsedMs, isExpired } from '@/domain/entities/session'
import { AUTO_LIMIT_MS } from '@/domain/constants'

describe('Session', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('createSession', () => {
    it('creates an active session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      expect(session.startedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
      expect(session.stoppedAt).toBeNull()
      expect(session.durationMs).toBeNull()
      expect(session.date).toBe('2026-04-05')
      expect(session.id).toBeDefined()
    })
  })

  describe('stopSession', () => {
    it('stops an active session and records duration', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T11:30:00Z'))
      const stopped = stopSession(session)

      expect(stopped.stoppedAt).toEqual(new Date('2026-04-05T11:30:00Z'))
      expect(stopped.durationMs).toBe(90 * 60 * 1000) // 1.5 hours
    })

    it('throws if session is already stopped', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(session)

      expect(() => stopSession(stopped)).toThrow('уже завершена')
    })
  })

  describe('getElapsedMs', () => {
    it('returns elapsed time for active session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      expect(getElapsedMs(session)).toBe(45 * 60 * 1000)
    })

    it('returns duration for stopped session', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T10:45:00Z'))
      const stopped = stopSession(session)

      vi.setSystemTime(new Date('2026-04-05T12:00:00Z'))
      expect(getElapsedMs(stopped)).toBe(45 * 60 * 1000)
    })
  })

  describe('isExpired', () => {
    it('returns false for session under limit', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T12:00:00Z'))

      expect(isExpired(session)).toBe(false)
    })

    it('returns true for session over 3 hours', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      vi.setSystemTime(new Date('2026-04-05T13:01:00Z'))

      expect(isExpired(session)).toBe(true)
    })

    it('returns false for stopped sessions', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })
      const stopped = stopSession(session)

      vi.setSystemTime(new Date('2026-04-05T20:00:00Z'))
      expect(isExpired(stopped)).toBe(false)
    })
  })

  describe('auto-limit stop', () => {
    it('caps duration at AUTO_LIMIT_MS when expired', () => {
      const session = createSession({ userId: 'user-1', activityId: 'act-1' })

      vi.setSystemTime(new Date('2026-04-05T14:00:00Z')) // 4 hours later
      const stopped = stopSession(session)

      expect(stopped.durationMs).toBe(AUTO_LIMIT_MS) // capped at 3h
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/domain/entities/session.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/domain/entities/session.ts`**

```ts
import { SessionData, UserId, ActivityId } from '@/domain/types'
import { AUTO_LIMIT_MS } from '@/domain/constants'

interface CreateSessionInput {
  userId: UserId
  activityId: ActivityId
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function createSession(input: CreateSessionInput): SessionData {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    activityId: input.activityId,
    startedAt: now,
    stoppedAt: null,
    durationMs: null,
    date: formatDate(now),
  }
}

export function stopSession(session: SessionData): SessionData {
  if (session.stoppedAt !== null) {
    throw new Error('Сессия уже завершена')
  }

  const now = new Date()
  const rawDuration = now.getTime() - session.startedAt.getTime()
  const durationMs = Math.min(rawDuration, AUTO_LIMIT_MS)

  return {
    ...session,
    stoppedAt: now,
    durationMs,
  }
}

export function getElapsedMs(session: SessionData): number {
  if (session.durationMs !== null) {
    return session.durationMs
  }
  return new Date().getTime() - session.startedAt.getTime()
}

export function isExpired(session: SessionData): boolean {
  if (session.stoppedAt !== null) {
    return false
  }
  return getElapsedMs(session) > AUTO_LIMIT_MS
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/domain/entities/session.test.ts
```

Expected: all 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/entities/session.ts tests/domain/entities/session.test.ts
git commit -m "Добавить сущность Session с автолимитом"
```

---

## Task 5: Book Entity & ReadingDetails

**Files:**
- Create: `src/domain/entities/book.ts`, `src/domain/entities/reading-details.ts`, `tests/domain/entities/book.test.ts`, `tests/domain/entities/reading-details.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/entities/book.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createBook, finishBook } from '@/domain/entities/book'

describe('Book', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('createBook', () => {
    it('creates a book with reading status', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки', author: 'Джеймс Клир' })

      expect(book.title).toBe('Атомные привычки')
      expect(book.author).toBe('Джеймс Клир')
      expect(book.status).toBe('reading')
      expect(book.finishedAt).toBeNull()
    })

    it('creates a book without author', () => {
      const book = createBook({ userId: 'user-1', title: 'Коран' })

      expect(book.author).toBeNull()
    })

    it('rejects empty title', () => {
      expect(() => createBook({ userId: 'user-1', title: '' })).toThrow('Название книги не может быть пустым')
    })
  })

  describe('finishBook', () => {
    it('transitions book to finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки' })
      const finished = finishBook(book)

      expect(finished.status).toBe('finished')
      expect(finished.finishedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
    })

    it('throws if book is already finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки' })
      const finished = finishBook(book)

      expect(() => finishBook(finished)).toThrow('уже прочитана')
    })
  })
})
```

- [ ] **Step 2: Write failing tests `tests/domain/entities/reading-details.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { createReadingDetails } from '@/domain/entities/reading-details'

describe('ReadingDetails', () => {
  it('creates reading details with valid pages', () => {
    const details = createReadingDetails({
      sessionId: 'session-1',
      bookId: 'book-1',
      startPage: 50,
      endPage: 80,
      comment: 'Интересная глава',
    })

    expect(details.startPage).toBe(50)
    expect(details.endPage).toBe(80)
    expect(details.comment).toBe('Интересная глава')
  })

  it('allows null endPage (session in progress)', () => {
    const details = createReadingDetails({
      sessionId: 'session-1',
      bookId: 'book-1',
      startPage: 50,
      endPage: null,
      comment: null,
    })

    expect(details.endPage).toBeNull()
  })

  it('rejects endPage less than startPage', () => {
    expect(() =>
      createReadingDetails({
        sessionId: 'session-1',
        bookId: 'book-1',
        startPage: 80,
        endPage: 50,
        comment: null,
      })
    ).toThrow('Конечная страница не может быть меньше начальной')
  })

  it('rejects negative startPage', () => {
    expect(() =>
      createReadingDetails({
        sessionId: 'session-1',
        bookId: 'book-1',
        startPage: -1,
        endPage: null,
        comment: null,
      })
    ).toThrow('Номер страницы не может быть отрицательным')
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run tests/domain/entities/book.test.ts tests/domain/entities/reading-details.test.ts
```

Expected: FAIL — modules not found.

- [ ] **Step 4: Implement `src/domain/entities/book.ts`**

```ts
import { BookData, UserId } from '@/domain/types'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
}

export function createBook(input: CreateBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    status: 'reading',
    createdAt: new Date(),
    finishedAt: null,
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

- [ ] **Step 5: Implement `src/domain/entities/reading-details.ts`**

```ts
import { ReadingDetailsData, SessionId, BookId } from '@/domain/types'

interface CreateReadingDetailsInput {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
}

export function createReadingDetails(input: CreateReadingDetailsInput): ReadingDetailsData {
  if (input.startPage < 0) {
    throw new Error('Номер страницы не может быть отрицательным')
  }
  if (input.endPage !== null && input.endPage < input.startPage) {
    throw new Error('Конечная страница не может быть меньше начальной')
  }

  return {
    sessionId: input.sessionId,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment?.trim() ?? null,
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
npx vitest run tests/domain/entities/book.test.ts tests/domain/entities/reading-details.test.ts
```

Expected: all 7 tests PASS.

- [ ] **Step 7: Commit**

```bash
git add src/domain/entities/book.ts src/domain/entities/reading-details.ts tests/domain/entities/book.test.ts tests/domain/entities/reading-details.test.ts
git commit -m "Добавить сущности Book и ReadingDetails"
```

---

## Task 6: StreakCalculator

**Files:**
- Create: `src/domain/services/streak-calculator.ts`, `tests/domain/services/streak-calculator.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/services/streak-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, activityId: string = 'act-1'): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId,
    startedAt: new Date(`${date}T10:00:00Z`),
    stoppedAt: new Date(`${date}T11:00:00Z`),
    durationMs: 3600000,
    date,
  }
}

describe('StreakCalculator', () => {
  it('returns 0 for no sessions', () => {
    const result = calculateStreak([], '2026-04-05')
    expect(result.currentStreak).toBe(0)
    expect(result.longestStreak).toBe(0)
  })

  it('returns 1 for a single session today', () => {
    const sessions = [makeSession('2026-04-05')]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(1)
  })

  it('counts consecutive days', () => {
    const sessions = [
      makeSession('2026-04-03'),
      makeSession('2026-04-04'),
      makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(3)
  })

  it('breaks streak on missing day', () => {
    const sessions = [
      makeSession('2026-04-02'),
      makeSession('2026-04-04'),
      makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(2)
  })

  it('streak is 0 if no session today', () => {
    const sessions = [
      makeSession('2026-04-03'),
      makeSession('2026-04-04'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(0)
  })

  it('tracks longest streak separately', () => {
    const sessions = [
      makeSession('2026-03-01'),
      makeSession('2026-03-02'),
      makeSession('2026-03-03'),
      makeSession('2026-03-04'),
      makeSession('2026-03-05'),
      // gap
      makeSession('2026-04-04'),
      makeSession('2026-04-05'),
    ]
    const result = calculateStreak(sessions, '2026-04-05')
    expect(result.currentStreak).toBe(2)
    expect(result.longestStreak).toBe(5)
  })

  it('filters by activityId when provided', () => {
    const sessions = [
      makeSession('2026-04-03', 'reading'),
      makeSession('2026-04-04', 'cleaning'),
      makeSession('2026-04-05', 'reading'),
    ]
    const result = calculateStreak(sessions, '2026-04-05', 'reading')
    expect(result.currentStreak).toBe(1) // gap on 04-04 for reading
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/domain/services/streak-calculator.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement `src/domain/services/streak-calculator.ts`**

```ts
import { SessionData, ActivityId, StreakResult } from '@/domain/types'

export function calculateStreak(
  sessions: SessionData[],
  today: string,
  activityId?: ActivityId
): StreakResult {
  const filtered = activityId
    ? sessions.filter((s) => s.activityId === activityId)
    : sessions

  const uniqueDates = [...new Set(filtered.map((s) => s.date))].sort()

  if (uniqueDates.length === 0) {
    return { activityId: activityId ?? null, currentStreak: 0, longestStreak: 0 }
  }

  // Calculate all streaks
  let longestStreak = 1
  let currentRun = 1

  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(uniqueDates[i - 1])
    const curr = new Date(uniqueDates[i])
    const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)

    if (diffDays === 1) {
      currentRun++
    } else {
      currentRun = 1
    }

    if (currentRun > longestStreak) {
      longestStreak = currentRun
    }
  }

  // Current streak: must include today
  let currentStreak = 0
  if (uniqueDates[uniqueDates.length - 1] === today) {
    currentStreak = 1
    for (let i = uniqueDates.length - 2; i >= 0; i--) {
      const curr = new Date(uniqueDates[i + 1])
      const prev = new Date(uniqueDates[i])
      const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)

      if (diffDays === 1) {
        currentStreak++
      } else {
        break
      }
    }
  }

  return {
    activityId: activityId ?? null,
    currentStreak,
    longestStreak,
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/domain/services/streak-calculator.test.ts
```

Expected: all 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/services/streak-calculator.ts tests/domain/services/streak-calculator.test.ts
git commit -m "Добавить StreakCalculator"
```

---

## Task 7: Time Calculators (TotalTime, TimeByActivity, DailyTrend, AverageSession)

**Files:**
- Create: `src/domain/services/total-time-calculator.ts`, `src/domain/services/time-by-activity-calculator.ts`, `src/domain/services/daily-trend-calculator.ts`, `src/domain/services/average-session-calculator.ts`
- Create: `tests/domain/services/total-time-calculator.test.ts`, `tests/domain/services/time-by-activity-calculator.test.ts`, `tests/domain/services/daily-trend-calculator.test.ts`, `tests/domain/services/average-session-calculator.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/services/total-time-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { SessionData } from '@/domain/types'

function makeSession(durationMs: number): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId: 'act-1',
    startedAt: new Date(),
    stoppedAt: new Date(),
    durationMs,
    date: '2026-04-05',
  }
}

describe('TotalTimeCalculator', () => {
  it('returns 0 for empty sessions', () => {
    expect(calculateTotalTime([])).toBe(0)
  })

  it('sums durations of all sessions', () => {
    const sessions = [makeSession(3600000), makeSession(1800000)]
    expect(calculateTotalTime(sessions)).toBe(5400000)
  })

  it('ignores sessions with null duration (active)', () => {
    const sessions = [
      makeSession(3600000),
      { ...makeSession(0), durationMs: null },
    ]
    expect(calculateTotalTime(sessions)).toBe(3600000)
  })
})
```

- [ ] **Step 2: Write failing tests `tests/domain/services/time-by-activity-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { SessionData, ActivityData } from '@/domain/types'

function makeSession(activityId: string, durationMs: number): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId,
    startedAt: new Date(),
    stoppedAt: new Date(),
    durationMs,
    date: '2026-04-05',
  }
}

function makeActivity(id: string, name: string, icon: string): ActivityData {
  return {
    id,
    userId: 'user-1',
    name,
    icon,
    type: 'basic',
    isSystem: false,
    createdAt: new Date(),
  }
}

describe('TimeByActivityCalculator', () => {
  it('groups time by activity', () => {
    const activities = [
      makeActivity('act-1', 'Уборка', '🧹'),
      makeActivity('act-2', 'Чтение', '📖'),
    ]
    const sessions = [
      makeSession('act-1', 3600000),
      makeSession('act-2', 1800000),
      makeSession('act-1', 1800000),
    ]

    const result = calculateTimeByActivity(sessions, activities)

    expect(result).toHaveLength(2)
    expect(result.find((r) => r.activityId === 'act-1')?.totalMs).toBe(5400000)
    expect(result.find((r) => r.activityId === 'act-2')?.totalMs).toBe(1800000)
  })

  it('returns empty for no sessions', () => {
    expect(calculateTimeByActivity([], [])).toEqual([])
  })
})
```

- [ ] **Step 3: Write failing tests `tests/domain/services/daily-trend-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateDailyTrend } from '@/domain/services/daily-trend-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, durationMs: number): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId: 'act-1',
    startedAt: new Date(`${date}T10:00:00Z`),
    stoppedAt: new Date(`${date}T11:00:00Z`),
    durationMs,
    date,
  }
}

describe('DailyTrendCalculator', () => {
  it('aggregates time per day', () => {
    const sessions = [
      makeSession('2026-04-04', 3600000),
      makeSession('2026-04-04', 1800000),
      makeSession('2026-04-05', 7200000),
    ]

    const result = calculateDailyTrend(sessions)

    expect(result).toEqual([
      { date: '2026-04-04', totalMs: 5400000 },
      { date: '2026-04-05', totalMs: 7200000 },
    ])
  })

  it('returns sorted by date', () => {
    const sessions = [
      makeSession('2026-04-05', 1000),
      makeSession('2026-04-03', 2000),
    ]

    const result = calculateDailyTrend(sessions)
    expect(result[0].date).toBe('2026-04-03')
    expect(result[1].date).toBe('2026-04-05')
  })
})
```

- [ ] **Step 4: Write failing tests `tests/domain/services/average-session-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateAverageSession } from '@/domain/services/average-session-calculator'
import { SessionData } from '@/domain/types'

function makeSession(durationMs: number): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId: 'act-1',
    startedAt: new Date(),
    stoppedAt: new Date(),
    durationMs,
    date: '2026-04-05',
  }
}

describe('AverageSessionCalculator', () => {
  it('returns 0 for empty sessions', () => {
    expect(calculateAverageSession([])).toBe(0)
  })

  it('calculates average duration', () => {
    const sessions = [makeSession(3600000), makeSession(1800000)]
    expect(calculateAverageSession(sessions)).toBe(2700000)
  })

  it('ignores null durations', () => {
    const sessions = [
      makeSession(3600000),
      { ...makeSession(0), durationMs: null },
    ]
    expect(calculateAverageSession(sessions)).toBe(3600000)
  })
})
```

- [ ] **Step 5: Run tests to verify they fail**

```bash
npx vitest run tests/domain/services/total-time-calculator.test.ts tests/domain/services/time-by-activity-calculator.test.ts tests/domain/services/daily-trend-calculator.test.ts tests/domain/services/average-session-calculator.test.ts
```

Expected: all FAIL.

- [ ] **Step 6: Implement `src/domain/services/total-time-calculator.ts`**

```ts
import { SessionData } from '@/domain/types'

export function calculateTotalTime(sessions: SessionData[]): number {
  return sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
}
```

- [ ] **Step 7: Implement `src/domain/services/time-by-activity-calculator.ts`**

```ts
import { SessionData, ActivityData, ActivityTimeBreakdown } from '@/domain/types'

export function calculateTimeByActivity(
  sessions: SessionData[],
  activities: ActivityData[]
): ActivityTimeBreakdown[] {
  const byActivity = new Map<string, number>()

  for (const session of sessions) {
    if (session.durationMs === null) continue
    const current = byActivity.get(session.activityId) ?? 0
    byActivity.set(session.activityId, current + session.durationMs)
  }

  const activityMap = new Map(activities.map((a) => [a.id, a]))

  return [...byActivity.entries()].map(([activityId, totalMs]) => {
    const activity = activityMap.get(activityId)
    return {
      activityId,
      activityName: activity?.name ?? 'Неизвестно',
      activityIcon: activity?.icon ?? '❓',
      totalMs,
    }
  })
}
```

- [ ] **Step 8: Implement `src/domain/services/daily-trend-calculator.ts`**

```ts
import { SessionData, DailyTrend } from '@/domain/types'

export function calculateDailyTrend(sessions: SessionData[]): DailyTrend[] {
  const byDate = new Map<string, number>()

  for (const session of sessions) {
    if (session.durationMs === null) continue
    const current = byDate.get(session.date) ?? 0
    byDate.set(session.date, current + session.durationMs)
  }

  return [...byDate.entries()]
    .map(([date, totalMs]) => ({ date, totalMs }))
    .sort((a, b) => a.date.localeCompare(b.date))
}
```

- [ ] **Step 9: Implement `src/domain/services/average-session-calculator.ts`**

```ts
import { SessionData } from '@/domain/types'

export function calculateAverageSession(sessions: SessionData[]): number {
  const completed = sessions.filter((s) => s.durationMs !== null)
  if (completed.length === 0) return 0
  const total = completed.reduce((sum, s) => sum + s.durationMs!, 0)
  return Math.round(total / completed.length)
}
```

- [ ] **Step 10: Run tests to verify they pass**

```bash
npx vitest run tests/domain/services/total-time-calculator.test.ts tests/domain/services/time-by-activity-calculator.test.ts tests/domain/services/daily-trend-calculator.test.ts tests/domain/services/average-session-calculator.test.ts
```

Expected: all 10 tests PASS.

- [ ] **Step 11: Commit**

```bash
git add src/domain/services/total-time-calculator.ts src/domain/services/time-by-activity-calculator.ts src/domain/services/daily-trend-calculator.ts src/domain/services/average-session-calculator.ts tests/domain/services/
git commit -m "Добавить калькуляторы статистики: время, тренды, среднее"
```

---

## Task 8: PeriodComparisonCalculator & ReadingStatsCalculator

**Files:**
- Create: `src/domain/services/period-comparison-calculator.ts`, `src/domain/services/reading-stats-calculator.ts`
- Create: `tests/domain/services/period-comparison-calculator.test.ts`, `tests/domain/services/reading-stats-calculator.test.ts`

- [ ] **Step 1: Write failing tests `tests/domain/services/period-comparison-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { comparePeriods } from '@/domain/services/period-comparison-calculator'
import { SessionData } from '@/domain/types'

function makeSession(date: string, durationMs: number): SessionData {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    activityId: 'act-1',
    startedAt: new Date(`${date}T10:00:00Z`),
    stoppedAt: new Date(`${date}T11:00:00Z`),
    durationMs,
    date,
  }
}

describe('PeriodComparisonCalculator', () => {
  it('compares two sets of sessions', () => {
    const current = [makeSession('2026-04-01', 3600000), makeSession('2026-04-02', 3600000)]
    const previous = [makeSession('2026-03-01', 1800000)]

    const result = comparePeriods(current, previous)

    expect(result.currentPeriodMs).toBe(7200000)
    expect(result.previousPeriodMs).toBe(1800000)
    expect(result.differenceMs).toBe(5400000)
    expect(result.percentChange).toBe(300)
  })

  it('handles zero previous period', () => {
    const current = [makeSession('2026-04-01', 3600000)]
    const result = comparePeriods(current, [])

    expect(result.currentPeriodMs).toBe(3600000)
    expect(result.previousPeriodMs).toBe(0)
    expect(result.percentChange).toBe(100)
  })

  it('handles zero current period', () => {
    const previous = [makeSession('2026-03-01', 3600000)]
    const result = comparePeriods([], previous)

    expect(result.currentPeriodMs).toBe(0)
    expect(result.percentChange).toBe(-100)
  })
})
```

- [ ] **Step 2: Write failing tests `tests/domain/services/reading-stats-calculator.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { calculateReadingStats } from '@/domain/services/reading-stats-calculator'
import { SessionData, ReadingDetailsData, BookData } from '@/domain/types'

function makeReadingSession(
  durationMs: number,
  startPage: number,
  endPage: number,
  bookId: string
): { session: SessionData; details: ReadingDetailsData } {
  const sessionId = crypto.randomUUID()
  return {
    session: {
      id: sessionId,
      userId: 'user-1',
      activityId: 'reading-act',
      startedAt: new Date(),
      stoppedAt: new Date(),
      durationMs,
      date: '2026-04-05',
    },
    details: {
      sessionId,
      bookId,
      startPage,
      endPage,
      comment: null,
    },
  }
}

function makeBook(id: string, status: 'reading' | 'finished'): BookData {
  return {
    id,
    userId: 'user-1',
    title: 'Test Book',
    author: null,
    status,
    createdAt: new Date(),
    finishedAt: status === 'finished' ? new Date() : null,
  }
}

describe('ReadingStatsCalculator', () => {
  it('calculates reading statistics', () => {
    const s1 = makeReadingSession(3600000, 1, 30, 'book-1')
    const s2 = makeReadingSession(1800000, 30, 50, 'book-1')
    const books = [makeBook('book-1', 'reading'), makeBook('book-2', 'finished')]

    const result = calculateReadingStats(
      [s1.session, s2.session],
      [s1.details, s2.details],
      books
    )

    expect(result.totalTimeMs).toBe(5400000)
    expect(result.totalPages).toBe(49) // (30-1) + (50-30)
    expect(result.booksInProgress).toBe(1)
    expect(result.booksFinished).toBe(1)
    expect(result.avgPagesPerSession).toBe(24.5)
  })

  it('returns zeros for empty data', () => {
    const result = calculateReadingStats([], [], [])

    expect(result.totalTimeMs).toBe(0)
    expect(result.totalPages).toBe(0)
    expect(result.avgPagesPerSession).toBe(0)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run tests/domain/services/period-comparison-calculator.test.ts tests/domain/services/reading-stats-calculator.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement `src/domain/services/period-comparison-calculator.ts`**

```ts
import { SessionData, PeriodComparison } from '@/domain/types'

export function comparePeriods(
  currentSessions: SessionData[],
  previousSessions: SessionData[]
): PeriodComparison {
  const currentPeriodMs = currentSessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const previousPeriodMs = previousSessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const differenceMs = currentPeriodMs - previousPeriodMs

  let percentChange: number
  if (previousPeriodMs === 0 && currentPeriodMs === 0) {
    percentChange = 0
  } else if (previousPeriodMs === 0) {
    percentChange = 100
  } else if (currentPeriodMs === 0) {
    percentChange = -100
  } else {
    percentChange = Math.round((differenceMs / previousPeriodMs) * 100)
  }

  return { currentPeriodMs, previousPeriodMs, differenceMs, percentChange }
}
```

- [ ] **Step 5: Implement `src/domain/services/reading-stats-calculator.ts`**

```ts
import { SessionData, ReadingDetailsData, BookData, ReadingStats } from '@/domain/types'

export function calculateReadingStats(
  sessions: SessionData[],
  details: ReadingDetailsData[],
  books: BookData[]
): ReadingStats {
  const totalTimeMs = sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)

  const completedDetails = details.filter((d) => d.endPage !== null)
  const totalPages = completedDetails.reduce(
    (sum, d) => sum + (d.endPage! - d.startPage),
    0
  )

  const avgPagesPerSession =
    completedDetails.length > 0 ? totalPages / completedDetails.length : 0

  return {
    totalTimeMs,
    totalPages,
    booksFinished: books.filter((b) => b.status === 'finished').length,
    booksInProgress: books.filter((b) => b.status === 'reading').length,
    avgPagesPerSession,
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
npx vitest run tests/domain/services/period-comparison-calculator.test.ts tests/domain/services/reading-stats-calculator.test.ts
```

Expected: all 5 tests PASS.

- [ ] **Step 7: Commit**

```bash
git add src/domain/services/period-comparison-calculator.ts src/domain/services/reading-stats-calculator.ts tests/domain/services/
git commit -m "Добавить калькуляторы сравнения периодов и статистики чтения"
```

---

## Task 9: Repository Ports (Interfaces)

**Files:**
- Create: `src/application/ports/activity-repository.ts`, `src/application/ports/session-repository.ts`, `src/application/ports/book-repository.ts`

- [ ] **Step 1: Create `src/application/ports/activity-repository.ts`**

```ts
import { ActivityData, ActivityId, UserId } from '@/domain/types'

export interface ActivityRepository {
  getAll(userId: UserId): Promise<ActivityData[]>
  getById(id: ActivityId): Promise<ActivityData | null>
  save(activity: ActivityData): Promise<void>
  delete(id: ActivityId): Promise<void>
}
```

- [ ] **Step 2: Create `src/application/ports/session-repository.ts`**

```ts
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'

export interface SessionRepository {
  getActive(userId: UserId): Promise<SessionData | null>
  getById(id: SessionId): Promise<SessionData | null>
  getByDateRange(userId: UserId, from: string, to: string): Promise<SessionData[]>
  getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]>
  save(session: SessionData): Promise<void>
  saveReadingDetails(details: ReadingDetailsData): Promise<void>
  getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null>
  getReadingDetailsByDateRange(userId: UserId, from: string, to: string): Promise<ReadingDetailsData[]>
}
```

- [ ] **Step 3: Create `src/application/ports/book-repository.ts`**

```ts
import { BookData, BookId, UserId } from '@/domain/types'

export interface BookRepository {
  getAll(userId: UserId): Promise<BookData[]>
  getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]>
  getById(id: BookId): Promise<BookData | null>
  save(book: BookData): Promise<void>
}
```

- [ ] **Step 4: Commit**

```bash
git add src/application/ports/
git commit -m "Добавить интерфейсы репозиториев"
```

---

## Task 10: Use Cases

**Files:**
- Create: `src/application/usecases/start-timer.ts`, `src/application/usecases/stop-timer.ts`, `src/application/usecases/create-activity.ts`, `src/application/usecases/add-system-activity.ts`, `src/application/usecases/manage-book.ts`
- Create: `tests/application/usecases/start-timer.test.ts`, `tests/application/usecases/stop-timer.test.ts`, `tests/application/usecases/create-activity.test.ts`, `tests/application/usecases/manage-book.test.ts`

- [ ] **Step 1: Write failing tests `tests/application/usecases/start-timer.test.ts`**

```ts
import { describe, it, expect, vi } from 'vitest'
import { startTimer } from '@/application/usecases/start-timer'
import { SessionRepository } from '@/application/ports/session-repository'

function mockSessionRepo(activeSession: null | object = null): SessionRepository {
  return {
    getActive: vi.fn().mockResolvedValue(activeSession),
    save: vi.fn().mockResolvedValue(undefined),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    saveReadingDetails: vi.fn(),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
  }
}

describe('StartTimer', () => {
  it('creates a new session', async () => {
    const repo = mockSessionRepo()
    const result = await startTimer(repo, { userId: 'user-1', activityId: 'act-1' })

    expect(result.activityId).toBe('act-1')
    expect(result.stoppedAt).toBeNull()
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('throws if a session is already active', async () => {
    const repo = mockSessionRepo({ id: 'existing' })

    await expect(
      startTimer(repo, { userId: 'user-1', activityId: 'act-1' })
    ).rejects.toThrow('уже есть активная сессия')
  })
})
```

- [ ] **Step 2: Write failing tests `tests/application/usecases/stop-timer.test.ts`**

```ts
import { describe, it, expect, vi } from 'vitest'
import { stopTimer } from '@/application/usecases/stop-timer'
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData } from '@/domain/types'

function makeActiveSession(): SessionData {
  return {
    id: 'session-1',
    userId: 'user-1',
    activityId: 'act-1',
    startedAt: new Date('2026-04-05T10:00:00Z'),
    stoppedAt: null,
    durationMs: null,
    date: '2026-04-05',
  }
}

function mockSessionRepo(activeSession: SessionData | null = null): SessionRepository {
  return {
    getActive: vi.fn().mockResolvedValue(activeSession),
    save: vi.fn().mockResolvedValue(undefined),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
  }
}

describe('StopTimer', () => {
  it('stops the active session', async () => {
    const repo = mockSessionRepo(makeActiveSession())
    const result = await stopTimer(repo, { userId: 'user-1' })

    expect(result.stoppedAt).not.toBeNull()
    expect(result.durationMs).not.toBeNull()
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('throws if no active session', async () => {
    const repo = mockSessionRepo(null)

    await expect(stopTimer(repo, { userId: 'user-1' })).rejects.toThrow('нет активной сессии')
  })

  it('saves reading details when provided', async () => {
    const repo = mockSessionRepo(makeActiveSession())

    await stopTimer(repo, {
      userId: 'user-1',
      readingDetails: { bookId: 'book-1', endPage: 80, comment: 'Хорошо' },
    })

    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
  })
})
```

- [ ] **Step 3: Write failing tests `tests/application/usecases/create-activity.test.ts`**

```ts
import { describe, it, expect, vi } from 'vitest'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { ActivityRepository } from '@/application/ports/activity-repository'

function mockActivityRepo(): ActivityRepository {
  return {
    getAll: vi.fn().mockResolvedValue([]),
    getById: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn(),
  }
}

describe('CreateActivity', () => {
  it('creates a custom activity', async () => {
    const repo = mockActivityRepo()
    const result = await createActivityUseCase(repo, {
      userId: 'user-1',
      name: 'Уборка',
      icon: '🧹',
    })

    expect(result.name).toBe('Уборка')
    expect(result.isSystem).toBe(false)
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('rejects system activity names', async () => {
    const repo = mockActivityRepo()

    await expect(
      createActivityUseCase(repo, { userId: 'user-1', name: 'Чтение', icon: '📖' })
    ).rejects.toThrow('совпадает с системным')
  })
})
```

- [ ] **Step 4: Write failing tests `tests/application/usecases/manage-book.test.ts`**

```ts
import { describe, it, expect, vi } from 'vitest'
import { createBookUseCase, finishBookUseCase } from '@/application/usecases/manage-book'
import { BookRepository } from '@/application/ports/book-repository'
import { BookData } from '@/domain/types'

function mockBookRepo(): BookRepository {
  return {
    getAll: vi.fn().mockResolvedValue([]),
    getByStatus: vi.fn().mockResolvedValue([]),
    getById: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
  }
}

describe('ManageBook', () => {
  it('creates a new book', async () => {
    const repo = mockBookRepo()
    const result = await createBookUseCase(repo, {
      userId: 'user-1',
      title: 'Атомные привычки',
      author: 'Джеймс Клир',
    })

    expect(result.title).toBe('Атомные привычки')
    expect(result.status).toBe('reading')
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('finishes a book', async () => {
    const book: BookData = {
      id: 'book-1',
      userId: 'user-1',
      title: 'Тест',
      author: null,
      status: 'reading',
      createdAt: new Date(),
      finishedAt: null,
    }
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(book)

    const result = await finishBookUseCase(repo, 'book-1')

    expect(result.status).toBe('finished')
    expect(repo.save).toHaveBeenCalledOnce()
  })
})
```

- [ ] **Step 5: Run tests to verify they fail**

```bash
npx vitest run tests/application/usecases/
```

Expected: all FAIL.

- [ ] **Step 6: Implement `src/application/usecases/start-timer.ts`**

```ts
import { SessionData, UserId, ActivityId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { createSession } from '@/domain/entities/session'

interface StartTimerInput {
  userId: UserId
  activityId: ActivityId
}

export async function startTimer(
  sessionRepo: SessionRepository,
  input: StartTimerInput
): Promise<SessionData> {
  const active = await sessionRepo.getActive(input.userId)
  if (active) {
    throw new Error('У вас уже есть активная сессия')
  }

  const session = createSession(input)
  await sessionRepo.save(session)
  return session
}
```

- [ ] **Step 7: Implement `src/application/usecases/stop-timer.ts`**

```ts
import { SessionData, UserId, BookId } from '@/domain/types'
import { SessionRepository } from '@/application/ports/session-repository'
import { stopSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'

interface StopTimerInput {
  userId: UserId
  readingDetails?: {
    bookId: BookId
    endPage: number
    comment: string | null
  }
}

export async function stopTimer(
  sessionRepo: SessionRepository,
  input: StopTimerInput
): Promise<SessionData> {
  const active = await sessionRepo.getActive(input.userId)
  if (!active) {
    throw new Error('У вас нет активной сессии')
  }

  const stopped = stopSession(active)
  await sessionRepo.save(stopped)

  if (input.readingDetails) {
    const existingDetails = await sessionRepo.getReadingDetails(active.id)
    if (existingDetails) {
      const details = createReadingDetails({
        sessionId: active.id,
        bookId: input.readingDetails.bookId,
        startPage: existingDetails.startPage,
        endPage: input.readingDetails.endPage,
        comment: input.readingDetails.comment,
      })
      await sessionRepo.saveReadingDetails(details)
    }
  }

  return stopped
}
```

- [ ] **Step 8: Implement `src/application/usecases/create-activity.ts`**

```ts
import { ActivityData, UserId } from '@/domain/types'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { createCustomActivity } from '@/domain/entities/activity'

interface CreateActivityInput {
  userId: UserId
  name: string
  icon: string
}

export async function createActivityUseCase(
  activityRepo: ActivityRepository,
  input: CreateActivityInput
): Promise<ActivityData> {
  const activity = createCustomActivity(input)
  await activityRepo.save(activity)
  return activity
}
```

- [ ] **Step 9: Implement `src/application/usecases/add-system-activity.ts`**

```ts
import { ActivityData, UserId } from '@/domain/types'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { createSystemActivity } from '@/domain/entities/activity'
import { SYSTEM_ACTIVITIES } from '@/domain/constants'

export async function addSystemActivityUseCase(
  activityRepo: ActivityRepository,
  userId: UserId,
  systemActivityName: string
): Promise<ActivityData> {
  const definition = SYSTEM_ACTIVITIES.find((a) => a.name === systemActivityName)
  if (!definition) {
    throw new Error(`Системное занятие "${systemActivityName}" не найдено`)
  }

  const activity = createSystemActivity({
    userId,
    name: definition.name,
    icon: definition.icon,
    type: definition.type,
  })
  await activityRepo.save(activity)
  return activity
}
```

- [ ] **Step 10: Implement `src/application/usecases/manage-book.ts`**

```ts
import { BookData, UserId, BookId } from '@/domain/types'
import { BookRepository } from '@/application/ports/book-repository'
import { createBook, finishBook } from '@/domain/entities/book'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
}

export async function createBookUseCase(
  bookRepo: BookRepository,
  input: CreateBookInput
): Promise<BookData> {
  const book = createBook(input)
  await bookRepo.save(book)
  return book
}

export async function finishBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) {
    throw new Error('Книга не найдена')
  }

  const finished = finishBook(book)
  await bookRepo.save(finished)
  return finished
}
```

- [ ] **Step 11: Run tests to verify they pass**

```bash
npx vitest run tests/application/usecases/
```

Expected: all 8 tests PASS.

- [ ] **Step 12: Commit**

```bash
git add src/application/ tests/application/
git commit -m "Добавить use cases и интерфейсы репозиториев"
```

---

## Task 11: Supabase Setup & Database Schema

**Files:**
- Create: `src/infrastructure/supabase/client.ts`, `supabase/schema.sql`

- [ ] **Step 1: Create schema `supabase/schema.sql`**

Note: Supabase runs locally via Docker (configured in Task 0). ENV variables are already set in docker-compose.yml. No cloud project needed for local dev.

```sql
-- Activities
create table activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) not null,
  name text not null,
  icon text not null,
  type text not null check (type in ('basic', 'reading')),
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

alter table activities enable row level security;
create policy "Users see own activities" on activities for select using (auth.uid() = user_id);
create policy "Users insert own activities" on activities for insert with check (auth.uid() = user_id);
create policy "Users delete own activities" on activities for delete using (auth.uid() = user_id);

-- Sessions
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) not null,
  activity_id uuid references activities(id) not null,
  started_at timestamptz not null,
  stopped_at timestamptz,
  duration_ms bigint,
  date text not null
);

alter table sessions enable row level security;
create policy "Users see own sessions" on sessions for select using (auth.uid() = user_id);
create policy "Users insert own sessions" on sessions for insert with check (auth.uid() = user_id);
create policy "Users update own sessions" on sessions for update using (auth.uid() = user_id);

-- Reading details
create table reading_details (
  session_id uuid primary key references sessions(id),
  book_id uuid not null,
  start_page integer not null,
  end_page integer,
  comment text
);

alter table reading_details enable row level security;
create policy "Users see own reading details" on reading_details
  for select using (
    exists (select 1 from sessions where sessions.id = reading_details.session_id and sessions.user_id = auth.uid())
  );
create policy "Users insert own reading details" on reading_details
  for insert with check (
    exists (select 1 from sessions where sessions.id = reading_details.session_id and sessions.user_id = auth.uid())
  );
create policy "Users update own reading details" on reading_details
  for update using (
    exists (select 1 from sessions where sessions.id = reading_details.session_id and sessions.user_id = auth.uid())
  );

-- Books
create table books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) not null,
  title text not null,
  author text,
  status text not null check (status in ('reading', 'finished')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

alter table books enable row level security;
create policy "Users see own books" on books for select using (auth.uid() = user_id);
create policy "Users insert own books" on books for insert with check (auth.uid() = user_id);
create policy "Users update own books" on books for update using (auth.uid() = user_id);

-- Add foreign key from reading_details to books
alter table reading_details add constraint reading_details_book_id_fkey foreign key (book_id) references books(id);
```

- [ ] **Step 2: Run schema against local database**

```bash
docker compose exec supabase-db psql -U postgres -d talbina -f /dev/stdin < supabase/schema.sql
```

Note: The local Supabase DB does not have `auth.users` or `auth.uid()` out of the box. For local development, the schema will need to create the auth schema and a stub function, or RLS policies should be adjusted. The GoTrue container handles auth separately. For local dev, we can create the tables without RLS first, and add RLS when deploying to cloud Supabase.

- [ ] **Step 3: Create Supabase client `src/infrastructure/supabase/client.ts`**

```ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

- [ ] **Step 4: Commit**

```bash
git add supabase/schema.sql src/infrastructure/supabase/client.ts
git commit -m "Добавить схему БД и клиент Supabase"
```

---

## Task 12: Local Storage (IndexedDB via Dexie)

**Files:**
- Create: `src/infrastructure/storage/db.ts`, `src/infrastructure/storage/local-activity-repository.ts`, `src/infrastructure/storage/local-session-repository.ts`, `src/infrastructure/storage/local-book-repository.ts`

- [ ] **Step 1: Create Dexie database `src/infrastructure/storage/db.ts`**

```ts
import Dexie, { type EntityTable } from 'dexie'

interface ActivityRecord {
  id: string
  userId: string
  name: string
  icon: string
  type: string
  isSystem: boolean
  createdAt: string // ISO
  synced: boolean
}

interface SessionRecord {
  id: string
  userId: string
  activityId: string
  startedAt: string // ISO
  stoppedAt: string | null
  durationMs: number | null
  date: string
  synced: boolean
}

interface ReadingDetailRecord {
  sessionId: string
  bookId: string
  startPage: number
  endPage: number | null
  comment: string | null
  synced: boolean
}

interface BookRecord {
  id: string
  userId: string
  title: string
  author: string | null
  status: string
  createdAt: string
  finishedAt: string | null
  synced: boolean
}

const db = new Dexie('talbina') as Dexie & {
  activities: EntityTable<ActivityRecord, 'id'>
  sessions: EntityTable<SessionRecord, 'id'>
  readingDetails: EntityTable<ReadingDetailRecord, 'sessionId'>
  books: EntityTable<BookRecord, 'id'>
}

db.version(1).stores({
  activities: 'id, userId, [userId+name]',
  sessions: 'id, userId, activityId, date, [userId+date], [userId+stoppedAt]',
  readingDetails: 'sessionId, bookId',
  books: 'id, userId, [userId+status]',
})

export { db }
export type { ActivityRecord, SessionRecord, ReadingDetailRecord, BookRecord }
```

- [ ] **Step 2: Create `src/infrastructure/storage/local-activity-repository.ts`**

```ts
import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { db } from './db'

function toData(record: any): ActivityData {
  return { ...record, createdAt: new Date(record.createdAt) }
}

function toRecord(data: ActivityData) {
  return { ...data, createdAt: data.createdAt.toISOString(), synced: false }
}

export class LocalActivityRepository implements ActivityRepository {
  async getAll(userId: UserId): Promise<ActivityData[]> {
    const records = await db.activities.where('userId').equals(userId).toArray()
    return records.map(toData)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const record = await db.activities.get(id)
    return record ? toData(record) : null
  }

  async save(activity: ActivityData): Promise<void> {
    await db.activities.put(toRecord(activity))
  }

  async delete(id: ActivityId): Promise<void> {
    await db.activities.delete(id)
  }
}
```

- [ ] **Step 3: Create `src/infrastructure/storage/local-session-repository.ts`**

```ts
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'
import { db } from './db'

function toSessionData(record: any): SessionData {
  return {
    ...record,
    startedAt: new Date(record.startedAt),
    stoppedAt: record.stoppedAt ? new Date(record.stoppedAt) : null,
  }
}

function toSessionRecord(data: SessionData) {
  return {
    ...data,
    startedAt: data.startedAt.toISOString(),
    stoppedAt: data.stoppedAt?.toISOString() ?? null,
    synced: false,
  }
}

export class LocalSessionRepository implements SessionRepository {
  async getActive(userId: UserId): Promise<SessionData | null> {
    const records = await db.sessions
      .where('[userId+stoppedAt]')
      .equals([userId, ''])
      .toArray()

    // Dexie can't index nulls well, so filter manually
    const allForUser = await db.sessions.where('userId').equals(userId).toArray()
    const active = allForUser.find((r) => r.stoppedAt === null)
    return active ? toSessionData(active) : null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const record = await db.sessions.get(id)
    return record ? toSessionData(record) : null
  }

  async getByDateRange(userId: UserId, from: string, to: string): Promise<SessionData[]> {
    const records = await db.sessions
      .where('userId')
      .equals(userId)
      .filter((r) => r.date >= from && r.date <= to)
      .toArray()
    return records.map(toSessionData)
  }

  async getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]> {
    const records = await db.sessions
      .where('activityId')
      .equals(activityId)
      .filter((r) => r.date >= from && r.date <= to)
      .toArray()
    return records.map(toSessionData)
  }

  async save(session: SessionData): Promise<void> {
    await db.sessions.put(toSessionRecord(session))
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    await db.readingDetails.put({ ...details, synced: false })
  }

  async getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null> {
    const record = await db.readingDetails.get(sessionId)
    if (!record) return null
    const { synced, ...details } = record
    return details
  }

  async getReadingDetailsByDateRange(userId: UserId, from: string, to: string): Promise<ReadingDetailsData[]> {
    const sessions = await this.getByDateRange(userId, from, to)
    const sessionIds = sessions.map((s) => s.id)
    const records = await db.readingDetails.where('sessionId').anyOf(sessionIds).toArray()
    return records.map(({ synced, ...details }) => details)
  }
}
```

- [ ] **Step 4: Create `src/infrastructure/storage/local-book-repository.ts`**

```ts
import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { db } from './db'

function toData(record: any): BookData {
  return {
    ...record,
    createdAt: new Date(record.createdAt),
    finishedAt: record.finishedAt ? new Date(record.finishedAt) : null,
  }
}

function toRecord(data: BookData) {
  return {
    ...data,
    createdAt: data.createdAt.toISOString(),
    finishedAt: data.finishedAt?.toISOString() ?? null,
    synced: false,
  }
}

export class LocalBookRepository implements BookRepository {
  async getAll(userId: UserId): Promise<BookData[]> {
    const records = await db.books.where('userId').equals(userId).toArray()
    return records.map(toData)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const records = await db.books
      .where('[userId+status]')
      .equals([userId, status])
      .toArray()
    return records.map(toData)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const record = await db.books.get(id)
    return record ? toData(record) : null
  }

  async save(book: BookData): Promise<void> {
    await db.books.put(toRecord(book))
  }
}
```

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/storage/
git commit -m "Добавить локальные репозитории на IndexedDB"
```

---

## Task 13: Supabase Repositories

**Files:**
- Create: `src/infrastructure/supabase/supabase-activity-repository.ts`, `src/infrastructure/supabase/supabase-session-repository.ts`, `src/infrastructure/supabase/supabase-book-repository.ts`

- [ ] **Step 1: Create `src/infrastructure/supabase/supabase-activity-repository.ts`**

```ts
import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): ActivityData {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    type: row.type,
    isSystem: row.is_system,
    createdAt: new Date(row.created_at),
  }
}

function toRow(data: ActivityData) {
  return {
    id: data.id,
    user_id: data.userId,
    name: data.name,
    icon: data.icon,
    type: data.type,
    is_system: data.isSystem,
    created_at: data.createdAt.toISOString(),
  }
}

export class SupabaseActivityRepository implements ActivityRepository {
  async getAll(userId: UserId): Promise<ActivityData[]> {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .eq('user_id', userId)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async save(activity: ActivityData): Promise<void> {
    const { error } = await supabase
      .from('activities')
      .upsert(toRow(activity))
    if (error) throw error
  }

  async delete(id: ActivityId): Promise<void> {
    const { error } = await supabase
      .from('activities')
      .delete()
      .eq('id', id)
    if (error) throw error
  }
}
```

- [ ] **Step 2: Create `src/infrastructure/supabase/supabase-session-repository.ts`**

```ts
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData, SessionId, UserId, ActivityId, ReadingDetailsData } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): SessionData {
  return {
    id: row.id,
    userId: row.user_id,
    activityId: row.activity_id,
    startedAt: new Date(row.started_at),
    stoppedAt: row.stopped_at ? new Date(row.stopped_at) : null,
    durationMs: row.duration_ms,
    date: row.date,
  }
}

function toRow(data: SessionData) {
  return {
    id: data.id,
    user_id: data.userId,
    activity_id: data.activityId,
    started_at: data.startedAt.toISOString(),
    stopped_at: data.stoppedAt?.toISOString() ?? null,
    duration_ms: data.durationMs,
    date: data.date,
  }
}

export class SupabaseSessionRepository implements SessionRepository {
  async getActive(userId: UserId): Promise<SessionData | null> {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', userId)
      .is('stopped_at', null)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async getById(id: SessionId): Promise<SessionData | null> {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async getByDateRange(userId: UserId, from: string, to: string): Promise<SessionData[]> {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('date', from)
      .lte('date', to)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getByActivity(activityId: ActivityId, from: string, to: string): Promise<SessionData[]> {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('activity_id', activityId)
      .gte('date', from)
      .lte('date', to)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async save(session: SessionData): Promise<void> {
    const { error } = await supabase
      .from('sessions')
      .upsert(toRow(session))
    if (error) throw error
  }

  async saveReadingDetails(details: ReadingDetailsData): Promise<void> {
    const { error } = await supabase
      .from('reading_details')
      .upsert({
        session_id: details.sessionId,
        book_id: details.bookId,
        start_page: details.startPage,
        end_page: details.endPage,
        comment: details.comment,
      })
    if (error) throw error
  }

  async getReadingDetails(sessionId: SessionId): Promise<ReadingDetailsData | null> {
    const { data, error } = await supabase
      .from('reading_details')
      .select('*')
      .eq('session_id', sessionId)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      sessionId: data.session_id,
      bookId: data.book_id,
      startPage: data.start_page,
      endPage: data.end_page,
      comment: data.comment,
    }
  }

  async getReadingDetailsByDateRange(userId: UserId, from: string, to: string): Promise<ReadingDetailsData[]> {
    const sessions = await this.getByDateRange(userId, from, to)
    const sessionIds = sessions.map((s) => s.id)
    if (sessionIds.length === 0) return []

    const { data, error } = await supabase
      .from('reading_details')
      .select('*')
      .in('session_id', sessionIds)
    if (error) throw error

    return (data ?? []).map((row) => ({
      sessionId: row.session_id,
      bookId: row.book_id,
      startPage: row.start_page,
      endPage: row.end_page,
      comment: row.comment,
    }))
  }
}
```

- [ ] **Step 3: Create `src/infrastructure/supabase/supabase-book-repository.ts`**

```ts
import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): BookData {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    author: row.author,
    status: row.status,
    createdAt: new Date(row.created_at),
    finishedAt: row.finished_at ? new Date(row.finished_at) : null,
  }
}

function toRow(data: BookData) {
  return {
    id: data.id,
    user_id: data.userId,
    title: data.title,
    author: data.author,
    status: data.status,
    created_at: data.createdAt.toISOString(),
    finished_at: data.finishedAt?.toISOString() ?? null,
  }
}

export class SupabaseBookRepository implements BookRepository {
  async getAll(userId: UserId): Promise<BookData[]> {
    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('user_id', userId)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('user_id', userId)
      .eq('status', status)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async save(book: BookData): Promise<void> {
    const { error } = await supabase
      .from('books')
      .upsert(toRow(book))
    if (error) throw error
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/infrastructure/supabase/
git commit -m "Добавить Supabase репозитории"
```

---

## Task 14: Sync Engine

**Files:**
- Create: `src/infrastructure/sync/sync-engine.ts`

- [ ] **Step 1: Create `src/infrastructure/sync/sync-engine.ts`**

```ts
import { db } from '@/infrastructure/storage/db'
import { supabase } from '@/infrastructure/supabase/client'

async function syncTable(
  tableName: 'activities' | 'sessions' | 'books' | 'readingDetails',
  remoteTable: string,
  toRow: (record: any) => any
) {
  const unsynced = await db[tableName].filter((r: any) => !r.synced).toArray()

  for (const record of unsynced) {
    const row = toRow(record)
    const { error } = await supabase.from(remoteTable).upsert(row)

    if (!error) {
      const key = tableName === 'readingDetails' ? record.sessionId : record.id
      await db[tableName].update(key, { synced: true })
    }
  }
}

export async function syncAll(): Promise<void> {
  const online = navigator.onLine
  if (!online) return

  await syncTable('activities', 'activities', (r) => ({
    id: r.id,
    user_id: r.userId,
    name: r.name,
    icon: r.icon,
    type: r.type,
    is_system: r.isSystem,
    created_at: r.createdAt,
  }))

  await syncTable('sessions', 'sessions', (r) => ({
    id: r.id,
    user_id: r.userId,
    activity_id: r.activityId,
    started_at: r.startedAt,
    stopped_at: r.stoppedAt,
    duration_ms: r.durationMs,
    date: r.date,
  }))

  await syncTable('books', 'books', (r) => ({
    id: r.id,
    user_id: r.userId,
    title: r.title,
    author: r.author,
    status: r.status,
    created_at: r.createdAt,
    finished_at: r.finishedAt,
  }))

  await syncTable('readingDetails', 'reading_details', (r) => ({
    session_id: r.sessionId,
    book_id: r.bookId,
    start_page: r.startPage,
    end_page: r.endPage,
    comment: r.comment,
  }))
}

export function startAutoSync(intervalMs: number = 30000): () => void {
  const id = setInterval(syncAll, intervalMs)
  window.addEventListener('online', syncAll)

  return () => {
    clearInterval(id)
    window.removeEventListener('online', syncAll)
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/infrastructure/sync/
git commit -m "Добавить движок синхронизации offline/online"
```

---

## Task 15: Auth Pages & Router

**Files:**
- Create: `src/presentation/hooks/use-auth.ts`, `src/presentation/pages/login-page.tsx`, `src/presentation/pages/register-page.tsx`, `src/presentation/router.tsx`
- Modify: `src/app.tsx`, `src/main.tsx`

- [ ] **Step 1: Create `src/presentation/hooks/use-auth.ts`**

```tsx
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/infrastructure/supabase/client'
import type { User } from '@supabase/supabase-js'

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  return { user, loading, signUp, signIn, signOut }
}
```

- [ ] **Step 2: Create `src/presentation/pages/login-page.tsx`**

```tsx
import { useState, FormEvent } from 'react'
import { useAuth } from '@/presentation/hooks/use-auth'
import { Link, useNavigate } from 'react-router-dom'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await signIn(email, password)
      navigate('/')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <h1>Тальбина</h1>
      <h2>Вход</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Входим...' : 'Войти'}
        </button>
      </form>
      <p>
        Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
      </p>
    </div>
  )
}
```

- [ ] **Step 3: Create `src/presentation/pages/register-page.tsx`**

```tsx
import { useState, FormEvent } from 'react'
import { useAuth } from '@/presentation/hooks/use-auth'
import { Link, useNavigate } from 'react-router-dom'

export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await signUp(email, password)
      navigate('/')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <h1>Тальбина</h1>
      <h2>Регистрация</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Создаём...' : 'Создать аккаунт'}
        </button>
      </form>
      <p>
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </div>
  )
}
```

- [ ] **Step 4: Create `src/presentation/router.tsx`**

```tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { LoginPage } from '@/presentation/pages/login-page'
import { RegisterPage } from '@/presentation/pages/register-page'
import { HomePage } from '@/presentation/pages/home-page'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" />

  return <>{children}</>
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) return <div className="loading">Загрузка...</div>
  if (user) return <Navigate to="/" />

  return <>{children}</>
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 5: Create placeholder `src/presentation/pages/home-page.tsx`**

```tsx
export function HomePage() {
  return <div>Главная (заглушка)</div>
}
```

- [ ] **Step 6: Update `src/app.tsx`**

```tsx
import { AppRouter } from '@/presentation/router'

export default function App() {
  return <AppRouter />
}
```

- [ ] **Step 7: Update `src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 8: Verify dev server runs**

```bash
npm run dev
```

Expected: app loads, shows login page.

- [ ] **Step 9: Commit**

```bash
git add src/presentation/ src/app.tsx src/main.tsx
git commit -m "Добавить авторизацию, роутинг и страницы входа/регистрации"
```

---

## Task 16: Composition Root & Hooks

**Files:**
- Create: `src/presentation/providers/app-provider.tsx`, `src/presentation/hooks/use-activities.ts`, `src/presentation/hooks/use-timer.ts`, `src/presentation/hooks/use-sessions.ts`, `src/presentation/hooks/use-books.ts`, `src/presentation/hooks/use-sync.ts`

- [ ] **Step 1: Create `src/presentation/providers/app-provider.tsx`**

```tsx
import { createContext, useContext, useMemo } from 'react'
import { LocalActivityRepository } from '@/infrastructure/storage/local-activity-repository'
import { LocalSessionRepository } from '@/infrastructure/storage/local-session-repository'
import { LocalBookRepository } from '@/infrastructure/storage/local-book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'

interface Repositories {
  activityRepo: ActivityRepository
  sessionRepo: SessionRepository
  bookRepo: BookRepository
}

const RepoContext = createContext<Repositories | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const repos = useMemo(() => ({
    activityRepo: new LocalActivityRepository(),
    sessionRepo: new LocalSessionRepository(),
    bookRepo: new LocalBookRepository(),
  }), [])

  return (
    <RepoContext.Provider value={repos}>
      {children}
    </RepoContext.Provider>
  )
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
```

- [ ] **Step 2: Create `src/presentation/hooks/use-activities.ts`**

```tsx
import { useState, useEffect, useCallback } from 'react'
import { ActivityData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'

export function useActivities() {
  const { user } = useAuth()
  const { activityRepo } = useRepositories()
  const [activities, setActivities] = useState<ActivityData[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    const data = await activityRepo.getAll(user.id)
    setActivities(data)
    setLoading(false)
  }, [user, activityRepo])

  useEffect(() => { refresh() }, [refresh])

  const createActivity = useCallback(async (name: string, icon: string) => {
    if (!user) return
    await createActivityUseCase(activityRepo, { userId: user.id, name, icon })
    await refresh()
  }, [user, activityRepo, refresh])

  const addSystemActivity = useCallback(async (systemName: string) => {
    if (!user) return
    await addSystemActivityUseCase(activityRepo, user.id, systemName)
    await refresh()
  }, [user, activityRepo, refresh])

  return { activities, loading, createActivity, addSystemActivity, refresh }
}
```

- [ ] **Step 3: Create `src/presentation/hooks/use-timer.ts`**

```tsx
import { useState, useEffect, useCallback, useRef } from 'react'
import { SessionData, ReadingDetailsData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'
import { getElapsedMs, isExpired } from '@/domain/entities/session'

export function useTimer() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const [activeSession, setActiveSession] = useState<SessionData | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const intervalRef = useRef<number | null>(null)

  // Load active session on mount
  useEffect(() => {
    if (!user) return
    sessionRepo.getActive(user.id).then(setActiveSession)
  }, [user, sessionRepo])

  // Tick every second while active
  useEffect(() => {
    if (!activeSession) {
      setElapsedMs(0)
      return
    }

    function tick() {
      if (activeSession && isExpired(activeSession)) {
        handleStop()
        return
      }
      setElapsedMs(activeSession ? getElapsedMs(activeSession) : 0)
    }

    tick()
    intervalRef.current = window.setInterval(tick, 1000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [activeSession])

  const handleStart = useCallback(async (
    activityId: string,
    readingDetails?: { bookId: string; startPage: number }
  ) => {
    if (!user) return
    const session = await startTimer(sessionRepo, { userId: user.id, activityId })

    if (readingDetails) {
      const { createReadingDetails } = await import('@/domain/entities/reading-details')
      const details = createReadingDetails({
        sessionId: session.id,
        bookId: readingDetails.bookId,
        startPage: readingDetails.startPage,
        endPage: null,
        comment: null,
      })
      await sessionRepo.saveReadingDetails(details)
    }

    setActiveSession(session)
  }, [user, sessionRepo])

  const handleStop = useCallback(async (
    readingDetails?: { bookId: string; endPage: number; comment: string | null }
  ) => {
    if (!user) return
    const stopped = await stopTimer(sessionRepo, {
      userId: user.id,
      readingDetails,
    })
    setActiveSession(null)
    return stopped
  }, [user, sessionRepo])

  return {
    activeSession,
    elapsedMs,
    isRunning: activeSession !== null,
    start: handleStart,
    stop: handleStop,
  }
}
```

- [ ] **Step 4: Create `src/presentation/hooks/use-books.ts`**

```tsx
import { useState, useEffect, useCallback } from 'react'
import { BookData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { createBookUseCase, finishBookUseCase } from '@/application/usecases/manage-book'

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

  const createBook = useCallback(async (title: string, author?: string) => {
    if (!user) return
    await createBookUseCase(bookRepo, { userId: user.id, title, author })
    await refresh()
  }, [user, bookRepo, refresh])

  const finishBook = useCallback(async (bookId: string) => {
    await finishBookUseCase(bookRepo, bookId)
    await refresh()
  }, [bookRepo, refresh])

  const activeBooks = books.filter((b) => b.status === 'reading')
  const finishedBooks = books.filter((b) => b.status === 'finished')

  return { books, activeBooks, finishedBooks, loading, createBook, finishBook, refresh }
}
```

- [ ] **Step 5: Create `src/presentation/hooks/use-sessions.ts`**

```tsx
import { useState, useCallback } from 'react'
import { SessionData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'

export function useSessions() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()

  const getByDateRange = useCallback(async (from: string, to: string): Promise<SessionData[]> => {
    if (!user) return []
    return sessionRepo.getByDateRange(user.id, from, to)
  }, [user, sessionRepo])

  const getByActivity = useCallback(async (activityId: string, from: string, to: string): Promise<SessionData[]> => {
    return sessionRepo.getByActivity(activityId, from, to)
  }, [sessionRepo])

  return { getByDateRange, getByActivity }
}
```

- [ ] **Step 6: Create `src/presentation/hooks/use-sync.ts`**

```tsx
import { useEffect } from 'react'
import { startAutoSync, syncAll } from '@/infrastructure/sync/sync-engine'
import { useAuth } from './use-auth'

export function useSync() {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) return

    syncAll()
    const stop = startAutoSync(30000)
    return stop
  }, [user])
}
```

- [ ] **Step 7: Wrap router with AppProvider in `src/app.tsx`**

```tsx
import { AppProvider } from '@/presentation/providers/app-provider'
import { AppRouter } from '@/presentation/router'

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  )
}
```

- [ ] **Step 8: Commit**

```bash
git add src/presentation/providers/ src/presentation/hooks/ src/app.tsx
git commit -m "Добавить DI провайдер, хуки и синхронизацию"
```

---

## Task 17: Home Page — Activity Grid & Timer

**Files:**
- Create: `src/presentation/components/activity-card.tsx`, `src/presentation/components/timer-display.tsx`, `src/presentation/components/today-summary.tsx`
- Modify: `src/presentation/pages/home-page.tsx`

- [ ] **Step 1: Create `src/presentation/components/activity-card.tsx`**

```tsx
interface ActivityCardProps {
  name: string
  icon: string
  onClick: () => void
}

export function ActivityCard({ name, icon, onClick }: ActivityCardProps) {
  return (
    <button className="activity-card" onClick={onClick}>
      <span className="activity-card__icon">{icon}</span>
      <span className="activity-card__name">{name}</span>
    </button>
  )
}
```

- [ ] **Step 2: Create `src/presentation/components/timer-display.tsx`**

```tsx
interface TimerDisplayProps {
  elapsedMs: number
  activityName: string
  activityIcon: string
  onStop: () => void
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function TimerDisplay({ elapsedMs, activityName, activityIcon, onStop }: TimerDisplayProps) {
  return (
    <div className="timer-display">
      <div className="timer-display__activity">
        <span className="timer-display__icon">{activityIcon}</span>
        <span className="timer-display__name">{activityName}</span>
      </div>
      <div className="timer-display__time">{formatTime(elapsedMs)}</div>
      <button className="timer-display__stop" onClick={onStop}>
        Стоп
      </button>
    </div>
  )
}
```

- [ ] **Step 3: Create `src/presentation/components/today-summary.tsx`**

```tsx
import { ActivityTimeBreakdown } from '@/domain/types'

interface TodaySummaryProps {
  breakdown: ActivityTimeBreakdown[]
  totalMs: number
}

function formatMinutes(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining > 0 ? `${hours} ч ${remaining} мин` : `${hours} ч`
}

export function TodaySummary({ breakdown, totalMs }: TodaySummaryProps) {
  if (breakdown.length === 0) {
    return <div className="today-summary"><p>Сегодня пока ничего</p></div>
  }

  return (
    <div className="today-summary">
      <h3>Сегодня — {formatMinutes(totalMs)}</h3>
      <ul>
        {breakdown.map((item) => (
          <li key={item.activityId}>
            {item.activityIcon} {item.activityName} — {formatMinutes(item.totalMs)}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 4: Implement `src/presentation/pages/home-page.tsx`**

```tsx
import { useState, useEffect } from 'react'
import { useTimer } from '@/presentation/hooks/use-timer'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useSessions } from '@/presentation/hooks/use-sessions'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useSync } from '@/presentation/hooks/use-sync'
import { ActivityCard } from '@/presentation/components/activity-card'
import { TimerDisplay } from '@/presentation/components/timer-display'
import { TodaySummary } from '@/presentation/components/today-summary'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { ActivityTimeBreakdown } from '@/domain/types'

export function HomePage() {
  const { signOut } = useAuth()
  const { activities } = useActivities()
  const { activeSession, elapsedMs, isRunning, start, stop } = useTimer()
  const { getByDateRange } = useSessions()
  const [todayBreakdown, setTodayBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [todayTotal, setTodayTotal] = useState(0)

  useSync()

  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    getByDateRange(today, today).then((sessions) => {
      setTodayBreakdown(calculateTimeByActivity(sessions, activities))
      setTodayTotal(calculateTotalTime(sessions))
    })
  }, [today, activities, isRunning])

  const activeActivity = activeSession
    ? activities.find((a) => a.id === activeSession.activityId)
    : null

  function handleActivityTap(activityId: string) {
    const activity = activities.find((a) => a.id === activityId)
    if (activity?.type === 'reading') {
      // TODO: show reading start form (Task 18)
      return
    }
    start(activityId)
  }

  return (
    <div className="home-page">
      <header className="home-page__header">
        <h1>Тальбина</h1>
        <button onClick={signOut} className="home-page__logout">Выйти</button>
      </header>

      {isRunning && activeActivity ? (
        <TimerDisplay
          elapsedMs={elapsedMs}
          activityName={activeActivity.name}
          activityIcon={activeActivity.icon}
          onStop={() => stop()}
        />
      ) : (
        <div className="activity-grid">
          {activities.map((activity) => (
            <ActivityCard
              key={activity.id}
              name={activity.name}
              icon={activity.icon}
              onClick={() => handleActivityTap(activity.id)}
            />
          ))}
        </div>
      )}

      <TodaySummary breakdown={todayBreakdown} totalMs={todayTotal} />
    </div>
  )
}
```

- [ ] **Step 5: Verify dev server**

```bash
npm run dev
```

Expected: after login, home page shows activity grid (empty if no activities yet).

- [ ] **Step 6: Commit**

```bash
git add src/presentation/components/activity-card.tsx src/presentation/components/timer-display.tsx src/presentation/components/today-summary.tsx src/presentation/pages/home-page.tsx
git commit -m "Добавить главный экран с таймером и сеткой занятий"
```

---

## Task 18: Reading Flow (Start & Stop Forms)

**Files:**
- Create: `src/presentation/components/reading-start-form.tsx`, `src/presentation/components/reading-stop-form.tsx`
- Modify: `src/presentation/pages/home-page.tsx`

- [ ] **Step 1: Create `src/presentation/components/reading-start-form.tsx`**

```tsx
import { useState, FormEvent } from 'react'
import { BookData } from '@/domain/types'

interface ReadingStartFormProps {
  books: BookData[]
  onStart: (bookId: string, startPage: number) => void
  onCreateBook: (title: string, author?: string) => Promise<void>
  onCancel: () => void
}

export function ReadingStartForm({ books, onStart, onCreateBook, onCancel }: ReadingStartFormProps) {
  const [selectedBookId, setSelectedBookId] = useState(books[0]?.id ?? '')
  const [startPage, setStartPage] = useState('')
  const [showNewBook, setShowNewBook] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newAuthor, setNewAuthor] = useState('')

  async function handleNewBook(e: FormEvent) {
    e.preventDefault()
    await onCreateBook(newTitle, newAuthor || undefined)
    setShowNewBook(false)
    setNewTitle('')
    setNewAuthor('')
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onStart(selectedBookId, Number(startPage))
  }

  return (
    <div className="reading-start-form">
      <h2>📖 Начать чтение</h2>

      {showNewBook ? (
        <form onSubmit={handleNewBook}>
          <input placeholder="Название книги" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
          <input placeholder="Автор (необязательно)" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} />
          <button type="submit">Добавить книгу</button>
          <button type="button" onClick={() => setShowNewBook(false)}>Отмена</button>
        </form>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>Книга</label>
          <select value={selectedBookId} onChange={(e) => setSelectedBookId(e.target.value)}>
            {books.map((book) => (
              <option key={book.id} value={book.id}>{book.title}</option>
            ))}
          </select>
          <button type="button" onClick={() => setShowNewBook(true)}>+ Новая книга</button>

          <label>Начальная страница</label>
          <input
            type="number"
            min={0}
            value={startPage}
            onChange={(e) => setStartPage(e.target.value)}
            required
          />

          <button type="submit" disabled={!selectedBookId || !startPage}>Начать</button>
          <button type="button" onClick={onCancel}>Отмена</button>
        </form>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Create `src/presentation/components/reading-stop-form.tsx`**

```tsx
import { useState, FormEvent } from 'react'

interface ReadingStopFormProps {
  bookTitle: string
  onStop: (endPage: number, comment: string | null) => void
}

export function ReadingStopForm({ bookTitle, onStop }: ReadingStopFormProps) {
  const [endPage, setEndPage] = useState('')
  const [comment, setComment] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onStop(Number(endPage), comment.trim() || null)
  }

  return (
    <div className="reading-stop-form">
      <h2>📖 Завершить чтение</h2>
      <p>Книга: {bookTitle}</p>
      <form onSubmit={handleSubmit}>
        <label>Конечная страница</label>
        <input
          type="number"
          min={0}
          value={endPage}
          onChange={(e) => setEndPage(e.target.value)}
          required
        />

        <label>Комментарий (необязательно)</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Что запомнилось?"
        />

        <button type="submit" disabled={!endPage}>Завершить</button>
      </form>
    </div>
  )
}
```

- [ ] **Step 3: Update `src/presentation/pages/home-page.tsx` to handle reading flow**

Add state for reading forms and integrate ReadingStartForm / ReadingStopForm. Replace the `handleActivityTap` function's reading TODO with showing ReadingStartForm. When stopping a reading session, show ReadingStopForm instead of immediately stopping.

Key changes:
- Add `showReadingStart`, `showReadingStop` state
- Import and render `ReadingStartForm` when `showReadingStart` is true
- Import and render `ReadingStopForm` when stopping and active activity type is `reading`
- Use `useBooks` hook for book data

- [ ] **Step 4: Verify reading flow in dev server**

```bash
npm run dev
```

Expected: tapping reading activity shows book selection form. Stopping shows end page form.

- [ ] **Step 5: Commit**

```bash
git add src/presentation/components/reading-start-form.tsx src/presentation/components/reading-stop-form.tsx src/presentation/pages/home-page.tsx
git commit -m "Добавить формы запуска и остановки сессии чтения"
```

---

## Task 19: Onboarding Page

**Files:**
- Create: `src/presentation/pages/onboarding-page.tsx`
- Modify: `src/presentation/router.tsx`

- [ ] **Step 1: Create `src/presentation/pages/onboarding-page.tsx`**

```tsx
import { useState } from 'react'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useNavigate } from 'react-router-dom'
import { SYSTEM_ACTIVITIES } from '@/domain/constants'

export function OnboardingPage() {
  const { activities, createActivity, addSystemActivity } = useActivities()
  const navigate = useNavigate()
  const [customName, setCustomName] = useState('')
  const [customIcon, setCustomIcon] = useState('')

  async function handleAddSystem(name: string) {
    await addSystemActivity(name)
  }

  async function handleAddCustom() {
    if (!customName || !customIcon) return
    await createActivity(customName, customIcon)
    setCustomName('')
    setCustomIcon('')
  }

  function handleDone() {
    navigate('/')
  }

  return (
    <div className="onboarding-page">
      <h1>Тальбина</h1>
      <h2>Добавь занятия</h2>

      <div className="onboarding-section">
        <h3>Готовые занятия</h3>
        {SYSTEM_ACTIVITIES.map((sa) => (
          <button
            key={sa.name}
            onClick={() => handleAddSystem(sa.name)}
            disabled={activities.some((a) => a.name === sa.name)}
          >
            {sa.icon} {sa.name}
          </button>
        ))}
      </div>

      <div className="onboarding-section">
        <h3>Создать своё</h3>
        <input placeholder="Название" value={customName} onChange={(e) => setCustomName(e.target.value)} />
        <input placeholder="Иконка (эмодзи)" value={customIcon} onChange={(e) => setCustomIcon(e.target.value)} />
        <button onClick={handleAddCustom} disabled={!customName || !customIcon}>Добавить</button>
      </div>

      {activities.length > 0 && (
        <div className="onboarding-section">
          <h3>Твои занятия:</h3>
          <ul>
            {activities.map((a) => (
              <li key={a.id}>{a.icon} {a.name}</li>
            ))}
          </ul>
          <button onClick={handleDone} className="onboarding-done">Готово</button>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Add onboarding route to `src/presentation/router.tsx`**

Import `OnboardingPage` and add route:
```tsx
<Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
```

Add logic to redirect to `/onboarding` when user has no activities (in the home page or via a check in router).

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/onboarding-page.tsx src/presentation/router.tsx
git commit -m "Добавить страницу онбординга с выбором занятий"
```

---

## Task 20: Statistics Pages

**Files:**
- Create: `src/presentation/hooks/use-stats.ts`, `src/presentation/components/daily-chart.tsx`, `src/presentation/components/streak-badge.tsx`, `src/presentation/components/stat-card.tsx`, `src/presentation/pages/stats-page.tsx`, `src/presentation/pages/activity-stats-page.tsx`, `src/presentation/pages/reading-stats-page.tsx`

- [ ] **Step 1: Create `src/presentation/hooks/use-stats.ts`**

```tsx
import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useActivities } from './use-activities'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateTimeByActivity } from '@/domain/services/time-by-activity-calculator'
import { calculateDailyTrend } from '@/domain/services/daily-trend-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { calculateAverageSession } from '@/domain/services/average-session-calculator'
import { DailyTrend, ActivityTimeBreakdown, StreakResult } from '@/domain/types'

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
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)]
}

export function useWeeklyStats() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()
  const { activities } = useActivities()
  const [totalMs, setTotalMs] = useState(0)
  const [breakdown, setBreakdown] = useState<ActivityTimeBreakdown[]>([])
  const [dailyTrend, setDailyTrend] = useState<DailyTrend[]>([])
  const [streak, setStreak] = useState<StreakResult>({ activityId: null, currentStreak: 0, longestStreak: 0 })

  useEffect(() => {
    if (!user) return

    const [from, to] = getWeekRange()
    const today = new Date().toISOString().slice(0, 10)

    sessionRepo.getByDateRange(user.id, from, to).then((sessions) => {
      setTotalMs(calculateTotalTime(sessions))
      setBreakdown(calculateTimeByActivity(sessions, activities))
      setDailyTrend(calculateDailyTrend(sessions))
    })

    // Streak needs all sessions
    sessionRepo.getByDateRange(user.id, '2000-01-01', today).then((allSessions) => {
      setStreak(calculateStreak(allSessions, today))
    })
  }, [user, sessionRepo, activities])

  return { totalMs, breakdown, dailyTrend, streak }
}
```

- [ ] **Step 2: Create `src/presentation/components/daily-chart.tsx`**

```tsx
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { DailyTrend } from '@/domain/types'

interface DailyChartProps {
  data: DailyTrend[]
}

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function getDayLabel(date: string): string {
  const d = new Date(date)
  const day = d.getDay()
  return DAYS[(day + 6) % 7]
}

export function DailyChart({ data }: DailyChartProps) {
  const chartData = data.map((d) => ({
    name: getDayLabel(d.date),
    hours: Math.round((d.totalMs / 3600000) * 10) / 10,
  }))

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={chartData}>
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip formatter={(value: number) => `${value} ч`} />
        <Bar dataKey="hours" fill="#E8A0BF" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
```

- [ ] **Step 3: Create `src/presentation/components/streak-badge.tsx`**

```tsx
import { StreakResult } from '@/domain/types'

interface StreakBadgeProps {
  streak: StreakResult
}

export function StreakBadge({ streak }: StreakBadgeProps) {
  if (streak.currentStreak === 0) return null

  return (
    <div className="streak-badge">
      🔥 {streak.currentStreak} {streak.currentStreak === 1 ? 'день' : 'дней'} подряд
    </div>
  )
}
```

- [ ] **Step 4: Create `src/presentation/components/stat-card.tsx`**

```tsx
interface StatCardProps {
  label: string
  value: string
}

export function StatCard({ label, value }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-card__value">{value}</div>
      <div className="stat-card__label">{label}</div>
    </div>
  )
}
```

- [ ] **Step 5: Create `src/presentation/pages/stats-page.tsx`**

```tsx
import { useWeeklyStats } from '@/presentation/hooks/use-stats'
import { DailyChart } from '@/presentation/components/daily-chart'
import { StreakBadge } from '@/presentation/components/streak-badge'
import { StatCard } from '@/presentation/components/stat-card'

function formatHours(ms: number): string {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.round((ms % 3600000) / 60000)
  return hours > 0 ? `${hours} ч ${minutes} мин` : `${minutes} мин`
}

export function StatsPage() {
  const { totalMs, breakdown, dailyTrend, streak } = useWeeklyStats()

  return (
    <div className="stats-page">
      <h2>Статистика</h2>

      <StreakBadge streak={streak} />

      <StatCard label="Всего за неделю" value={formatHours(totalMs)} />

      <h3>По дням</h3>
      <DailyChart data={dailyTrend} />

      <h3>По занятиям</h3>
      <ul>
        {breakdown.map((item) => (
          <li key={item.activityId}>
            {item.activityIcon} {item.activityName} — {formatHours(item.totalMs)}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 6: Create `src/presentation/pages/activity-stats-page.tsx` and `src/presentation/pages/reading-stats-page.tsx`**

These pages follow the same pattern: use hooks to fetch sessions for a specific activity, display with calculators. `reading-stats-page.tsx` additionally uses `ReadingStatsCalculator` and shows book-specific data.

(Full code follows the same patterns established above — fetch sessions via hooks, call calculators, render with StatCard/DailyChart.)

- [ ] **Step 7: Add stats routes to `src/presentation/router.tsx`**

```tsx
<Route path="/stats" element={<ProtectedRoute><StatsPage /></ProtectedRoute>} />
<Route path="/stats/:activityId" element={<ProtectedRoute><ActivityStatsPage /></ProtectedRoute>} />
<Route path="/stats/reading" element={<ProtectedRoute><ReadingStatsPage /></ProtectedRoute>} />
```

- [ ] **Step 8: Add navigation between home and stats**

Add a bottom navigation bar or tab bar to switch between Home and Stats pages.

- [ ] **Step 9: Commit**

```bash
git add src/presentation/
git commit -m "Добавить страницы статистики с графиками и сериями"
```

---

## Task 21: Books Page

**Files:**
- Create: `src/presentation/components/book-list.tsx`, `src/presentation/pages/books-page.tsx`

- [ ] **Step 1: Create `src/presentation/components/book-list.tsx`**

```tsx
import { BookData } from '@/domain/types'

interface BookListProps {
  books: BookData[]
  onFinish?: (bookId: string) => void
}

export function BookList({ books, onFinish }: BookListProps) {
  return (
    <ul className="book-list">
      {books.map((book) => (
        <li key={book.id} className="book-list__item">
          <div>
            <strong>{book.title}</strong>
            {book.author && <span> — {book.author}</span>}
          </div>
          {book.status === 'reading' && onFinish && (
            <button onClick={() => onFinish(book.id)}>Прочитана</button>
          )}
        </li>
      ))}
    </ul>
  )
}
```

- [ ] **Step 2: Create `src/presentation/pages/books-page.tsx`**

```tsx
import { useBooks } from '@/presentation/hooks/use-books'
import { BookList } from '@/presentation/components/book-list'
import { useState } from 'react'

export function BooksPage() {
  const { activeBooks, finishedBooks, createBook, finishBook } = useBooks()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')

  async function handleAdd() {
    if (!title) return
    await createBook(title, author || undefined)
    setTitle('')
    setAuthor('')
  }

  return (
    <div className="books-page">
      <h2>📖 Книги</h2>

      <div className="books-add">
        <input placeholder="Название" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input placeholder="Автор" value={author} onChange={(e) => setAuthor(e.target.value)} />
        <button onClick={handleAdd} disabled={!title}>Добавить</button>
      </div>

      <h3>Читаю</h3>
      <BookList books={activeBooks} onFinish={finishBook} />

      {finishedBooks.length > 0 && (
        <>
          <h3>Прочитано</h3>
          <BookList books={finishedBooks} />
        </>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Add route in `src/presentation/router.tsx`**

```tsx
<Route path="/books" element={<ProtectedRoute><BooksPage /></ProtectedRoute>} />
```

- [ ] **Step 4: Commit**

```bash
git add src/presentation/components/book-list.tsx src/presentation/pages/books-page.tsx src/presentation/router.tsx
git commit -m "Добавить страницу управления книгами"
```

---

## Task 22: PWA Configuration

**Files:**
- Modify: `vite.config.ts`
- Create: `public/manifest.json`, PWA icons

- [ ] **Step 1: Install PWA plugin**

```bash
npm install -D vite-plugin-pwa
```

- [ ] **Step 2: Update `vite.config.ts`**

```ts
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Тальбина',
        short_name: 'Тальбина',
        description: 'Трекер продуктивности',
        theme_color: '#FFF5F5',
        background_color: '#FFF5F5',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
      },
    }),
  ],
  // ... rest of config
})
```

- [ ] **Step 3: Create placeholder icons**

Create `public/icon-192.png` and `public/icon-512.png` (pink circle with "Т" as placeholder — replace with real icon later).

- [ ] **Step 4: Build and verify PWA**

```bash
npm run build
npx serve dist
```

Open in Chrome, check DevTools → Application → Manifest and Service Worker are registered. Test "Add to Home Screen" on mobile.

- [ ] **Step 5: Commit**

```bash
git add vite.config.ts public/
git commit -m "Настроить PWA с manifest и service worker"
```

---

## Task 23: Styling with Stitch Design

**Files:**
- Create/Modify: `src/index.css` or extracted CSS from Stitch

- [ ] **Step 1: Export CSS from Stitch**

Export the React components from Google Stitch. Extract the CSS styles and color tokens.

- [ ] **Step 2: Create global CSS variables**

```css
:root {
  --color-bg: #FFF5F5;
  --color-card: #FFFFFF;
  --color-border: #F3E0E0;
  --color-accent: #E8A0BF;
  --color-text: #4A3B3B;
  --color-text-secondary: #A08B8B;
  --radius: 16px;
  --shadow: 0 2px 8px rgba(173, 20, 87, 0.06);
}
```

- [ ] **Step 3: Apply styles to all components**

Apply the Stitch design tokens across all components. Ensure consistent look matching the approved mockups.

- [ ] **Step 4: Test on mobile viewport**

Use Chrome DevTools mobile mode. Verify the design looks correct on iPhone dimensions (375x812).

- [ ] **Step 5: Commit**

```bash
git add src/
git commit -m "Применить дизайн из Stitch: розовая палитра и минимализм"
```

---

## Task 24: Deploy

- [ ] **Step 1: Create GitHub repository**

```bash
git remote add origin <repo-url>
git push -u origin main
```

- [ ] **Step 2: Deploy to Vercel**

Connect GitHub repo to Vercel. Set environment variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

- [ ] **Step 3: Verify deployment**

Open the deployed URL. Register, add activities, start timer, verify everything works.

- [ ] **Step 4: Test PWA install on iPhone**

Open URL in Safari → Share → Add to Home Screen. Verify app launches as standalone, timer works with screen off.

- [ ] **Step 5: Commit any deployment fixes**

```bash
git add -A
git commit -m "Финальные правки для деплоя"
```
