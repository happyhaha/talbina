# Talbina

## Философия

Talbina — не приложение для трекинга книг. Это вещь, которой приятно пользоваться. Которая чувствуется как своя. Как блокнот на тумбочке рядом с книгой.

Проектирование исходит из жизни читателя, а не из функций. Под капотом — запросы в БД. Но на верхнем уровне должно быть видно, что это продумано от людей к людям. Это главный вектор — возвращаемся к нему снова и снова чтобы понимать правильно ли движемся.

### Домен — читательская жизнь

У каждого читателя три реальности одновременно:

- **Прошлое** — книги которые уже прочитал. История, багаж. Хочу помнить что читал, когда, какие мысли были. Как фотоальбом.
- **Настоящее** — книга которую читаю прямо сейчас. Где я, сколько осталось, ощущение движения. Не "запустить таймер", а "сесть читать".
- **Будущее** — книги которые хочу прочитать. Порекомендовали, увидел, нашёл. Не забыть, видеть что ждёт впереди.

### Язык приложения = язык читателя

Человек не думает "создать запись". Он думает "я дочитал книгу, хочу сохранить" или "мне посоветовали, надо не забыть". Приложение говорит на этом языке. Не "Добавить книгу" → "Что ты сейчас читаешь?". Не "Создать сессию" → "Продолжить чтение".

### Принцип проектирования

Вопрос не "какие фичи нужны?", а "как живёт человек который читает книги, и как ему помочь не мешая?". Приложение помогает структурировать прочитанное, трекать текущее, планировать будущее.

**Ядро** — чтение (библиотека, прогресс, страницы, инсайты). **Бонус** — трекинг других занятий простым таймером (медитация, учёба, спорт).

Русскоязычный интерфейс, нежный розовый дизайн (Material Design 3).

## Как работать с этим проектом

### Принципы

- **Веди процесс сам.** Предлагай решения, не жди указаний. Пользователь ожидает инициативы.
- **Проверяй перед демонстрацией.** Никогда не проси пользователя тестировать фичу, пока сам не убедился что она работает (curl, tsc, vitest, код-ревью flow).
- **Коммиты** — одно предложение на русском, без Co-Authored-By. Коммить только по просьбе.
- **UI из дизайна** — если пользователь даёт HTML (из Google Stitch), копируй структуру один-в-один. Не интерпретируй, не упрощай.
- **Не добавляй лишнего** — никаких "улучшений" сверх задачи. Не добавляй docstrings, комментарии, type annotations к коду который не менял.

### Алгоритм работы над задачей

```
1. ПОНЯТЬ  → Прочитай связанные файлы. Не предлагай изменений в коде который не читал.
2. ПЛАН    → Для сложных задач — озвучь план в 2-3 предложениях, дождись подтверждения.
3. СДЕЛАТЬ → Измени код. Предпочитай Edit существующих файлов, не создавай новых без нужды.
4. ПРОВЕРИТЬ → tsc --noEmit + vitest run. Для UI — пройди flow мысленно или curl-ом.
5. ПОКАЗАТЬ → Только после проверки скажи "проверяй".
```

### Команды проверки

```bash
npx tsc --noEmit          # TypeScript — должен быть чистый
npx vitest run             # Тесты — 1 known failure (session.isExpired)
npx vite --host            # Dev-сервер на :5173
docker compose up -d       # Поднять локальный Supabase (Kong :8000, DB :5432)
```

### Структура БД (миграции вручную)

Автоматических миграций нет. Для изменения схемы:
1. Обнови `supabase/schema-cloud.sql` (полная схема для новых проектов)
2. Скажи пользователю SQL для ALTER в Supabase Dashboard → SQL Editor
3. Для локальной БД: `docker exec talbina-supabase-db-1 psql -U postgres -d talbina -c "ALTER ..."`
4. После изменения схемы: `docker restart talbina-supabase-rest-1` (PostgREST кэширует схему)

## Архитектура

Clean Architecture, 4 слоя. Зависимости идут внутрь: Presentation → Application → Domain ← Infrastructure.

```
src/
├── domain/           # Бизнес-логика (чистая, без зависимостей)
│   ├── types/        # Все интерфейсы: ActivityData, SessionData, BookData, ReadingDetailsData
│   ├── entities/     # Фабрики: createBook(), stopSession(), createActivity()
│   ├── services/     # Калькуляторы: streak, trends, insights, reading-stats
│   └── constants.ts  # AUTO_LIMIT_MS (3ч), ACTIVITY_COLORS, SYSTEM_ACTIVITIES
│
├── application/      # Юзкейсы и порты
│   ├── usecases/     # startTimer, stopTimer, createActivity, manageBook
│   └── ports/        # Интерфейсы репозиториев (ActivityRepository, SessionRepository, BookRepository)
│
├── infrastructure/   # Реализация репозиториев
│   └── supabase/     # client.ts + 3 репозитория (toData/toRow маппинг)
│
└── presentation/     # React UI
    ├── components/   # TimerDisplay, ReadingStartForm, ReadingStopForm, BookQuiz, BottomNav, UpdatePrompt
    ├── hooks/        # useTimer, useActivities, useBooks, useSessions, useStats, useAuth, useTheme
    ├── pages/        # HomePage, StatsPage, ActivityDetailPage, ProfilePage, LoginPage, etc.
    ├── providers/    # AppProvider (DI), AuthProvider
    └── router.tsx    # Все роуты, guards (ProtectedRoute, GuestRoute)
```

## Ключевые модели

```typescript
ActivityData   { id, userId, name, icon, color, type: 'basic'|'reading', isSystem, createdAt, archivedAt }
SessionData    { id, userId, activityId, startedAt, stoppedAt, durationMs, date }
BookData       { id, userId, title, author, totalPages, initialPage, status: 'reading'|'finished', ... }
ReadingDetailsData { sessionId, bookId, startPage, endPage, comment }
```

## Роуты

```
/              → HomePage (главная + таймер — один компонент, таймер рендерится условно)
/stats         → StatsPage (недельная статистика)
/stats/:id     → ActivityDetailPage (детали занятия)
/profile       → ProfilePage
/login         → LoginPage (GuestRoute)
/register      → RegisterPage (GuestRoute)
/welcome       → WelcomePage (только если welcomeSeen=false)
/onboarding    → OnboardingPage (выбор занятий)
```

Все переходы между табами (BottomNav) используют `replace: true` — не засоряют историю.
Служебные переходы (login→home, onboarding→home) тоже `replace: true`.

## Ключевые flow

### Старт чтения
1. Главная → тап "Чтение"
2. Если 1 книга → сразу таймер (auto-start). Если >1 → список, тап на книгу → таймер.
3. Мини-карточка последней книги на главной — один тап для быстрого старта.

### Остановка чтения
1. Stop → если < 30с → сессия удаляется, возврат на главную
2. Stop → форма: "на какой странице?" + комментарий
3. Если endPage >= totalPages → экран с конфетти "Книга прочитана!", книга → finished
4. После завершения → navigate в `/stats/:activityId`

### Добавление книги (BookQuiz)
1. 5 шагов: название → автор → страницы → "уже читаете?" → текущая страница
2. `initialPage` сохраняется в книге (не в sessionStorage)
3. Прогресс-бар: `getLastPage()` учитывает и `initialPage`, и `reading_details`

### Прогресс чтения
```typescript
function getLastPage(bookId): number {
  const initial = book.initialPage ?? 0
  const details = readingDetails.filter(d => d.bookId === bookId)
  if (details.length === 0) return initial
  return Math.max(initial, ...details.map(d => d.endPage ?? d.startPage))
}
```

## PWA

- `registerType: 'prompt'` — плашка "Доступно обновление" с кнопкой
- Проверка обновлений каждые 10 секунд (для разработки)
- Компонент: `UpdatePrompt` в `App.tsx`

## Стек

- React 18 + TypeScript 5 (strict)
- Vite 5 + vite-plugin-pwa
- Tailwind CSS 3 + Material Design 3 color tokens
- Supabase (PostgreSQL 15 + Auth + PostgREST)
- Vitest + @testing-library/react
- Docker Compose (локальная разработка)
- Vercel (продакшен)

## Тесты

```
tests/
├── domain/entities/     # activity, session, book, reading-details
├── domain/services/     # streak, total-time, daily-trend, average-session, period-comparison, reading-stats, time-by-activity
└── application/usecases/ # start-timer, stop-timer, create-activity, manage-book
```

Все тесты unit/integration, без UI-тестов. Known failure: `session.isExpired` (дата в тесте устарела).

## Docker (локальная разработка)

```yaml
# docker-compose.yml
app:          # Vite dev-сервер (:5173) — можно не использовать, запускать Vite на хосте
supabase-db:  # PostgreSQL 15 (:5432), user: postgres, pass: postgres, db: talbina
supabase-auth: # GoTrue (:9999)
supabase-rest: # PostgREST (:3000)
supabase-kong: # Kong API Gateway (:8000) — агрегирует auth + REST
```

`.env` нужен с `VITE_SUPABASE_URL=http://localhost:8000` и `VITE_SUPABASE_ANON_KEY=...`

## Таблицы БД

```sql
activities       (id, user_id, name, icon, color, type, is_system, created_at, archived_at)
activity_sessions (id, user_id, activity_id, started_at, stopped_at, duration_ms, date)
books            (id, user_id, title, author, total_pages, initial_page, cover_url, status, created_at, finished_at)
reading_details  (session_id PK→activity_sessions, book_id→books, start_page, end_page, comment)
user_settings    (user_id PK→auth.users, welcome_seen, created_at)
```

RLS-политики: каждый пользователь видит только свои данные.
