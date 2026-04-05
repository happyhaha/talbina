# Online-First Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch data layer from offline-first (IndexedDB) to online-first (Supabase) so data syncs across devices automatically.

**Architecture:** Replace Local (IndexedDB) repository instances with Supabase repository instances in the DI container (`AppProvider`). Remove the sync engine. All hooks and use cases work through port interfaces — no changes needed in them.

**Tech Stack:** React, TypeScript, Supabase, Dexie (retained but unused)

---

### Task 1: Switch DI container to Supabase repositories

**Files:**
- Modify: `src/presentation/providers/app-provider.tsx`

- [ ] **Step 1: Replace Local imports with Supabase imports and swap instances**

Change `app-provider.tsx` to:

```typescript
import { createContext, useContext, useMemo } from 'react'
import { SupabaseActivityRepository } from '@/infrastructure/supabase/supabase-activity-repository'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { SupabaseBookRepository } from '@/infrastructure/supabase/supabase-book-repository'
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
    activityRepo: new SupabaseActivityRepository(),
    sessionRepo: new SupabaseSessionRepository(),
    bookRepo: new SupabaseBookRepository(),
  }), [])

  return <RepoContext.Provider value={repos}>{children}</RepoContext.Provider>
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `docker compose exec app npx tsc --noEmit`
Expected: No errors (Supabase repos implement the same interfaces as Local repos)

- [ ] **Step 3: Commit**

```bash
git add src/presentation/providers/app-provider.tsx
git commit -m "Переключить DI на Supabase репозитории (online-first)"
```

---

### Task 2: Remove sync engine usage

**Files:**
- Modify: `src/presentation/pages/home-page.tsx`

- [ ] **Step 1: Remove useSync import and call from home-page**

In `src/presentation/pages/home-page.tsx`:
- Remove line: `import { useSync } from '@/presentation/hooks/use-sync'`
- Remove line: `useSync()`

- [ ] **Step 2: Verify TypeScript compiles**

Run: `docker compose exec app npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Run existing tests**

Run: `docker compose exec app npx vitest run`
Expected: All 56 tests pass (tests use domain layer, not infrastructure)

- [ ] **Step 4: Commit**

```bash
git add src/presentation/pages/home-page.tsx
git commit -m "Убрать sync engine из home page"
```

---

### Task 3: Manual E2E verification in browser

**Files:** None (testing only)

- [ ] **Step 1: Ensure Docker is running and schema is applied**

```bash
docker compose up -d
docker compose exec supabase-db psql -U postgres -d talbina < supabase/schema.sql
```

- [ ] **Step 2: Open http://localhost:5173, login as john@example.com / password123**

Expected:
- Login succeeds
- Redirects to home page (not onboarding — because john has activities in Supabase)
- 4 activity cards visible (Чтение + 3 custom activities)

- [ ] **Step 3: Tap an activity card to start a timer**

Expected: Timer starts, TimerDisplay shows elapsed time ticking up

- [ ] **Step 4: Stop the timer**

Expected: Timer stops, session saved. Verify in Supabase:
```bash
docker compose exec supabase-db psql -U postgres -d talbina -c "SELECT id, activity_id, started_at, stopped_at, duration_ms FROM activity_sessions ORDER BY started_at DESC LIMIT 1;"
```

- [ ] **Step 5: Check Stats page**

Navigate to /stats. Expected: Weekly stats show data from john's 28 seed sessions.

- [ ] **Step 6: Check Books page**

Navigate to /books. Expected: 3 books visible (from seed data).
