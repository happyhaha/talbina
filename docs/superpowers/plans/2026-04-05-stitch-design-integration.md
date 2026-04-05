# Stitch Design Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all live React components with pixel-perfect Stitch design markup from static pages, wiring up existing hooks/logic.

**Architecture:** Each static page (`src/presentation/pages/static/*-static.tsx`) is a reference for the matching live component. We copy the JSX verbatim, then inject dynamic data from hooks where static text/content was. TopAppBar and BottomNav become shared components matching the design. After all pages are done, delete static folder and routes.

**Tech Stack:** React, React Router, Tailwind v3, existing hooks (use-timer, use-activities, use-sessions, use-books, use-stats, use-auth)

---

## File Structure

**Modify:**
- `src/presentation/components/bottom-nav.tsx` — 4 tabs (Home/Timer/Stats/Profile) matching design
- `src/presentation/components/top-app-bar.tsx` — matching design header
- `src/presentation/pages/login-page.tsx` — design from `static/login-static.tsx` + auth logic
- `src/presentation/pages/register-page.tsx` — same design as login + signUp logic
- `src/presentation/pages/onboarding-page.tsx` — design from `static/onboarding-static.tsx` + activities logic
- `src/presentation/pages/home-page.tsx` — design from `static/home-static.tsx` + timer/activities logic
- `src/presentation/components/timer-display.tsx` — design from `static/timer-static.tsx` + timer props
- `src/presentation/pages/stats-page.tsx` — design from `static/stats-static.tsx` + weekly stats logic
- `src/presentation/pages/books-page.tsx` — design from `static/library-static.tsx` + books logic
- `src/presentation/components/reading-start-form.tsx` — design from `static/book-select-static.tsx` + form logic
- `src/presentation/components/reading-stop-form.tsx` — design from `static/session-end-static.tsx` + form logic
- `src/presentation/router.tsx` — remove static routes and imports
- `src/presentation/components/activity-card.tsx` — inline into home-page (design has no separate component)
- `src/presentation/components/today-summary.tsx` — inline into home-page (design has no separate component)

**Delete:**
- `src/presentation/pages/static/` — entire folder
- `src/presentation/components/stat-card.tsx` — no longer used
- `src/presentation/components/streak-badge.tsx` — inlined into stats-page
- `src/presentation/components/daily-chart.tsx` — replaced with design bar chart in stats-page
- `src/presentation/components/book-list.tsx` — inlined into books-page

**Key rule:** Take the EXACT JSX from the static page. Replace hardcoded text/data with dynamic values from hooks. Do NOT rearrange, rename classes, or "improve" the markup.

---

### Task 1: BottomNav — 4 tabs matching design

**Files:**
- Modify: `src/presentation/components/bottom-nav.tsx`

- [ ] **Step 1: Replace bottom-nav.tsx with design nav**

The design has 4 tabs: Home (`/`), Timer (no route — timer is a state on home), Stats (`/stats`), Profile (no route yet — placeholder). Timer tab is non-functional for now. Profile tab is non-functional for now.

```tsx
import { Link, useLocation } from 'react-router-dom'

export function BottomNav() {
  const { pathname } = useLocation()

  const items = [
    { path: '/', label: 'Home', icon: 'home' },
    { path: '/stats', label: 'Stats', icon: 'analytics' },
    { path: '/books', label: 'Profile', icon: 'person' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pb-safe h-16 bg-[#fcf9f7]/80 backdrop-blur-md shadow-[0_-4px_24px_rgba(50,51,49,0.04)] rounded-t-xl">
      {items.map((item) => {
        const active = pathname === item.path
        return (
          <Link
            key={item.path}
            to={item.path}
            className={active
              ? 'flex flex-col items-center justify-center bg-[#feb2bd]/20 text-[#894e58] rounded-xl px-3 py-1 active:scale-90 transition-all duration-300'
              : 'flex flex-col items-center justify-center text-[#323331]/50 px-3 py-1 active:scale-90 transition-all duration-300 hover:bg-[#f6f3f1]'
            }
          >
            <span
              className="material-symbols-outlined"
              style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >{item.icon}</span>
            <span className="text-[10px] uppercase tracking-wider mt-0.5">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/bottom-nav.tsx
git commit -m "Обновить навбар: 4 таба по дизайну"
```

---

### Task 2: TopAppBar — matching design

**Files:**
- Modify: `src/presentation/components/top-app-bar.tsx`

- [ ] **Step 1: Replace top-app-bar.tsx with design header**

Keep signOut logic. Match design from `home-static.tsx` header — spa icon + "talbina" + notifications button (notifications is visual-only for now, replaces logout visually but keeps logout onClick).

```tsx
import { useAuth } from '@/presentation/hooks/use-auth'

export function TopAppBar() {
  const { signOut } = useAuth()

  return (
    <header className="fixed top-0 w-full z-50 flex items-center justify-between px-4 h-14 bg-[#fcf9f7]/80 backdrop-blur-md shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[#894e58]">spa</span>
        <h1 className="font-headline text-xl font-bold text-[#894e58] lowercase tracking-tight">talbina</h1>
      </div>
      <button onClick={() => signOut().catch(() => {})} className="w-8 h-8 flex items-center justify-center text-[#323331]/60 hover:opacity-80 transition-opacity">
        <span className="material-symbols-outlined">logout</span>
      </button>
    </header>
  )
}
```

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/top-app-bar.tsx
git commit -m "Обновить шапку по дизайну"
```

---

### Task 3: LoginPage + RegisterPage

**Files:**
- Modify: `src/presentation/pages/login-page.tsx`
- Modify: `src/presentation/pages/register-page.tsx`

- [ ] **Step 1: Replace login-page.tsx**

Take EXACT markup from `static/login-static.tsx`. Wire up: form state (email, password, error, loading), handleSubmit with signIn, Link to /register instead of static button.

- [ ] **Step 2: Replace register-page.tsx**

Same design as login. Wire up: signUp instead of signIn, Link to /login, minLength={6} on password.

- [ ] **Step 3: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 4: Commit**

```bash
git add src/presentation/pages/login-page.tsx src/presentation/pages/register-page.tsx
git commit -m "Применить дизайн логин/регистрация"
```

---

### Task 4: OnboardingPage

**Files:**
- Modify: `src/presentation/pages/onboarding-page.tsx`

- [ ] **Step 1: Replace onboarding-page.tsx**

Take markup from `static/onboarding-static.tsx`. Wire up: SYSTEM_ACTIVITIES for the grid cards, addSystemActivity onClick, selected state from activities array, custom activity form (customName, customIcon, handleAddCustom), activities list, handleDone → navigate('/'), signOut button.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/onboarding-page.tsx
git commit -m "Применить дизайн онбординга"
```

---

### Task 5: HomePage (home view + activity grid + today summary)

**Files:**
- Modify: `src/presentation/pages/home-page.tsx`

- [ ] **Step 1: Replace home-page.tsx default return**

Take the `<main>` markup from `static/home-static.tsx` (hero section, activity grid, today summary). Replace:
- Static activity cards → `activities.map()` with same card markup, onClick → handleActivityTap
- Static today summary → dynamic todayBreakdown.map() + todayTotal
- Keep all existing hooks, state, effects, handler functions EXACTLY as they are
- Keep the reading start/stop/timer conditional returns as they are (they will be updated in later tasks)

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/home-page.tsx
git commit -m "Применить дизайн главной страницы"
```

---

### Task 6: TimerDisplay

**Files:**
- Modify: `src/presentation/components/timer-display.tsx`

- [ ] **Step 1: Replace timer-display.tsx**

Take markup from `static/timer-static.tsx` main section (not header/nav — those are in shared components). Wire up: elapsedMs → formatTime(), activityName, activityIcon in badge, onStop on stop button.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/timer-display.tsx
git commit -m "Применить дизайн таймера"
```

---

### Task 7: StatsPage (replaces stats-page + stat-card + streak-badge + daily-chart)

**Files:**
- Modify: `src/presentation/pages/stats-page.tsx`

- [ ] **Step 1: Replace stats-page.tsx**

Take markup from `static/stats-static.tsx` main section. Wire up: useWeeklyStats() → totalMs, breakdown, dailyTrend, streak. Replace static bar chart with dynamic dailyTrend data. Replace static activity list with breakdown.map(). Replace static streak badge with streak data.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/stats-page.tsx
git commit -m "Применить дизайн статистики"
```

---

### Task 8: BooksPage (replaces books-page + book-list)

**Files:**
- Modify: `src/presentation/pages/books-page.tsx`

- [ ] **Step 1: Replace books-page.tsx**

Take markup from `static/library-static.tsx` main section. Wire up: useBooks() → activeBooks, finishedBooks, createBook, finishBook. Replace static book cards with activeBooks.map(). Replace static finished list with finishedBooks.map(). Add book form toggle.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/pages/books-page.tsx
git commit -m "Применить дизайн библиотеки"
```

---

### Task 9: ReadingStartForm

**Files:**
- Modify: `src/presentation/components/reading-start-form.tsx`

- [ ] **Step 1: Replace reading-start-form.tsx**

Take markup from `static/book-select-static.tsx` main section. Wire up: books prop for grid, selectedBookId state, startPage input, onStart handler, onCreateBook with new book form toggle, onCancel.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/reading-start-form.tsx
git commit -m "Применить дизайн выбора книги"
```

---

### Task 10: ReadingStopForm

**Files:**
- Modify: `src/presentation/components/reading-stop-form.tsx`

- [ ] **Step 1: Replace reading-stop-form.tsx**

Take markup from `static/session-end-static.tsx` main section. Wire up: bookTitle prop in hero, endPage input, comment textarea, onStop handler.

- [ ] **Step 2: Verify build**

Run: `docker compose exec app npm run build`
Expected: success

- [ ] **Step 3: Commit**

```bash
git add src/presentation/components/reading-stop-form.tsx
git commit -m "Применить дизайн завершения сессии"
```

---

### Task 11: Cleanup — remove static pages and unused components

**Files:**
- Delete: `src/presentation/pages/static/` (entire folder)
- Delete: `src/presentation/components/stat-card.tsx`
- Delete: `src/presentation/components/streak-badge.tsx`
- Delete: `src/presentation/components/daily-chart.tsx`
- Delete: `src/presentation/components/book-list.tsx`
- Delete: `src/presentation/components/activity-card.tsx`
- Delete: `src/presentation/components/today-summary.tsx`
- Modify: `src/presentation/router.tsx` — remove static imports and routes

- [ ] **Step 1: Delete static folder**

```bash
rm -rf src/presentation/pages/static/
```

- [ ] **Step 2: Delete unused components**

```bash
rm src/presentation/components/stat-card.tsx
rm src/presentation/components/streak-badge.tsx
rm src/presentation/components/daily-chart.tsx
rm src/presentation/components/book-list.tsx
rm src/presentation/components/activity-card.tsx
rm src/presentation/components/today-summary.tsx
```

- [ ] **Step 3: Clean router.tsx**

Remove all static imports and `/static/*` routes. Keep only app routes.

```tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { LoginPage } from '@/presentation/pages/login-page'
import { RegisterPage } from '@/presentation/pages/register-page'
import { HomePage } from '@/presentation/pages/home-page'
import { OnboardingPage } from '@/presentation/pages/onboarding-page'
import { StatsPage } from '@/presentation/pages/stats-page'
import { BooksPage } from '@/presentation/pages/books-page'
import { BottomNav } from '@/presentation/components/bottom-nav'
import { TopAppBar } from '@/presentation/components/top-app-bar'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" />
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
        <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
        <Route path="/stats" element={<ProtectedRoute><StatsPage /></ProtectedRoute>} />
        <Route path="/books" element={<ProtectedRoute><BooksPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 4: Verify build**

Run: `docker compose exec app npm run build`
Expected: success, no unused imports

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Удалить статичные страницы и неиспользуемые компоненты"
```
