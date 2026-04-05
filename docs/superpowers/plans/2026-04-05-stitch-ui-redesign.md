# Stitch UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Redesign all UI to match Stitch mockups 1:1 (5 screens), including adding `total_pages` to books for progress tracking.

**Architecture:** Each React component is rewritten with Tailwind classes taken directly from Stitch HTML. Recharts replaced with CSS bars. `total_pages` added to BookData for progress percentages. Session history added to books page.

**Design source:** `/home/marlin/projects/stitch_gentle_time_tracker/`

---

## Tasks

### Task 0: Add total_pages to books (data layer)
- Add `total_pages INTEGER` column to `books` table in `supabase/schema.sql`
- Add `totalPages: number | null` to `BookData` in `src/domain/types/index.ts`
- Update `createBook` entity in `src/domain/entities/book.ts` to accept `totalPages`
- Update `createBookUseCase` in `src/application/usecases/manage-book.ts`
- Update `SupabaseBookRepository` mapping in `src/infrastructure/supabase/supabase-book-repository.ts`
- Run ALTER TABLE on running DB
- Update existing book tests

### Task 1: TopAppBar + Router layout
- Create `src/presentation/components/top-app-bar.tsx`
- Update `src/presentation/router.tsx` to include TopAppBar
- Remove old header from `src/presentation/pages/home-page.tsx`

### Task 2: BottomNav — match Stitch 4-tab design
- Rewrite `src/presentation/components/bottom-nav.tsx`

### Task 3: ActivityCard — match _4 design
- Rewrite `src/presentation/components/activity-card.tsx`

### Task 4: TimerDisplay — match _5 design
- Rewrite `src/presentation/components/timer-display.tsx`

### Task 5: TodaySummary — match _4 design
- Rewrite `src/presentation/components/today-summary.tsx`

### Task 6: HomePage layout — match _4
- Rewrite `src/presentation/pages/home-page.tsx`

### Task 7: DailyChart — CSS bars instead of Recharts, match _2
- Rewrite `src/presentation/components/daily-chart.tsx`

### Task 8: StreakBadge + StatCard — match _2
- Rewrite `src/presentation/components/streak-badge.tsx`
- Rewrite `src/presentation/components/stat-card.tsx`

### Task 9: StatsPage layout — match _2
- Rewrite `src/presentation/pages/stats-page.tsx`

### Task 10: ReadingStartForm — match _3
- Rewrite `src/presentation/components/reading-start-form.tsx`

### Task 11: BooksPage + BookList — match _1
- Rewrite `src/presentation/pages/books-page.tsx`
- Rewrite `src/presentation/components/book-list.tsx`

### Task 12: ReadingStopForm — align with design system
- Rewrite `src/presentation/components/reading-stop-form.tsx`

### Task 13: Clean up index.css
- Remove component CSS replaced by Tailwind

### Task 14: Final verification
- TypeScript, tests, visual check
