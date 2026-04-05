# Talbina — Текущий статус

**Дата:** 2026-04-05

## Что готово

### Инфраструктура
- Docker окружение: app (Node 22), supabase-db (Postgres 15), supabase-auth (GoTrue v2.143.0), supabase-rest (PostgREST), supabase-kong (API gateway)
- Запуск: `docker compose up -d`
- Dev server: http://localhost:5173
- Все npm команды через: `docker compose exec app <command>`

### Domain слой (полностью готов, 56 тестов)
- Entities: Activity, Session, Book, ReadingDetails
- Services/Calculators: StreakCalculator, TotalTimeCalculator, TimeByActivityCalculator, DailyTrendCalculator, AverageSessionCalculator, PeriodComparisonCalculator, ReadingStatsCalculator
- Constants: AUTO_LIMIT_MS (3 часа), SYSTEM_ACTIVITIES (Чтение)

### Application слой (готов, тесты есть)
- Ports: ActivityRepository, SessionRepository, BookRepository (интерфейсы)
- Use Cases: startTimer, stopTimer, createActivity, addSystemActivity, manageBook

### Infrastructure слой (готов)
- Supabase: client, схема БД, репозитории (activity, session, book)
- IndexedDB (Dexie): локальные репозитории для offline
- Sync Engine: local → cloud синхронизация каждые 30 сек
- **Важно:** таблица сессий в БД называется `activity_sessions` (не `sessions`) чтобы не конфликтовать с auth.sessions

### Presentation слой (готов, но требует доработки)
- AuthProvider (контекст авторизации)
- AppProvider (DI контейнер)
- Роутер с protected/guest routes
- Страницы: Login, Register, Onboarding, Home, Stats, Books
- Компоненты: ActivityCard, TimerDisplay, TodaySummary, ReadingStartForm, ReadingStopForm, StreakBadge, StatCard, DailyChart, BookList, BottomNav
- Хуки: useAuth, useActivities, useTimer, useBooks, useSessions, useStats, useSync

### Стили
- Tailwind CSS (через @tailwindcss/vite)
- Цветовая тема из Stitch: розовая палитра Material Design 3
- Шрифты: Montserrat (заголовки), Inter (текст)
- Все компоненты стилизованы через index.css

### PWA
- vite-plugin-pwa настроен
- Manifest: Тальбина, standalone, розовая тема
- SVG иконка-заглушка

## Что НЕ работает / Нужно доделать

### Критичное
1. **Sync cloud → local отсутствует.** Сейчас sync работает только в одну сторону (IndexedDB → Supabase). При логине данные из БД не подтягиваются в IndexedDB. Нужно:
   - При первом логине загрузить все данные из Supabase в IndexedDB
   - Или переключить приложение на чтение напрямую из Supabase (online-first) с fallback на IndexedDB

2. **Рыбные данные в PostgreSQL, но не в IndexedDB.** Для john@example.com (password: password123) добавлены данные в БД (4 занятия, 3 книги, 28 сессий за 2 недели), но приложение их не видит потому что читает из IndexedDB.

### Желательно
3. **Навигация с Home на Stats/Books** — BottomNav добавлен, но не тестировался в браузере
4. **Reading flow** — формы старт/стоп чтения добавлены, но полный E2E путь не тестировался
5. **Автостоп** на 3 часа — исправлен stale closure (useRef), но не тестировался вживую
6. **Стили** — базовые стили применены, но визуал может отличаться от макетов Stitch. Нужна ручная доводка.

## Что не начато

### Task 24: Deploy
- Создать GitHub репозиторий
- Задеплоить на Vercel/Netlify
- Настроить env переменные для продакшн Supabase
- Тест PWA install на iPhone

### Будущие улучшения
- Страница статистики по конкретному занятию (`/stats/:activityId`)
- Страница статистики чтения (`/stats/reading`) с книгами и страницами
- Ручное применение схемы при docker compose up (сейчас нужно руками: `docker compose exec supabase-db psql -U postgres -d talbina < supabase/schema.sql`)
- RLS policies для продакшн Supabase
- Полноценная двусторонняя синхронизация с конфликт-резолюшеном

## Аккаунты для тестирования

- **john@example.com / password123** — есть данные в PostgreSQL (4 занятия, 3 книги, 28 сессий). Но данные не видны в приложении из-за отсутствия cloud→local sync.
- Можно зарегистрировать нового пользователя — онбординг работает.

## Команды

```bash
# Запуск
docker compose up -d

# Тесты (56 тестов)
docker compose exec app npx vitest run

# TypeScript проверка
docker compose exec app npx tsc --noEmit

# Применить схему БД (после пересоздания контейнеров)
docker compose exec supabase-db psql -U postgres -d talbina < supabase/schema.sql

# Пересоздать всё с нуля
docker compose down -v && docker compose up -d
# Потом: docker compose exec supabase-db psql -U postgres -d talbina < supabase/schema.sql
```

## Ключевые файлы

- Спецификация: `docs/superpowers/specs/2026-04-05-talbina-design.md`
- План реализации: `docs/superpowers/plans/2026-04-05-talbina-implementation.md`
- Схема БД: `supabase/schema.sql`
- Docker: `docker-compose.yml`, `Dockerfile.dev`, `docker/`
- Стили: `src/index.css`
- Роутер: `src/presentation/router.tsx`
- Главная: `src/presentation/pages/home-page.tsx`
