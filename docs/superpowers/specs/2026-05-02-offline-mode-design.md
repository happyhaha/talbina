# Офлайн-режим Talbina

**Дата:** 2026-05-02
**Статус:** Draft, готов к плану реализации

## Зачем

Сейчас приложение требует постоянного интернета. Если жена открывает Talbina в метро, на самолёте или при потере wifi — таймер не стартует, пауза не работает, стоп молча проглатывается, экран книг пустой. Главный сценарий использования (взять и читать) ломается.

Цель: приложение работает офлайн так же как онлайн. Жена не должна замечать состояния сети, кроме случаев когда что-то реально пошло не так с синхронизацией.

## Опыт пользователя

### Что работает офлайн

- Просмотр всех книг (включая обложки, увиденные хотя бы раз онлайн)
- Просмотр активностей и статистики
- Старт/пауза/возобновление/стоп таймера
- Сохранение страниц, комментария, рейтинга после сессии
- Добавление и редактирование книги
- Добавление активности
- Удаление сессии (короткой <30с)
- Завершение книги, выставление рейтинга

### Что НЕ работает офлайн

- Логин/регистрация (требует Supabase Auth)
- Загрузка обложки по новому URL — URL сохраняется, картинка появится при возврате сети
- Шаринг изображения месяца (генерация работает, но шер требует сети для соц.сетей — это вне scope)

### Индикация состояния

Принцип: молчим когда хорошо, говорим когда нужно действие.

- **Норма (онлайн или офлайн с успешным синком):** ничего не показываем, приложение ведёт себя как обычно.
- **Синк не удался 3 раза подряд:** внизу экрана появляется тихая плашка "не удалось сохранить — проверьте интернет". Исчезает после первого успешного синка.
- **Память переполнена:** плашка "недостаточно памяти".
- **Токен авторизации протух:** редирект на логин с пометкой "сессия истекла", после логина очередь синкается.
- **Logout с несинкнутыми данными:** диалог "у вас есть несохранённые данные, выйти?".

## Архитектура

### Слои (без изменений в Domain/Application/Presentation)

```
Presentation (React) → Hooks → Repositories
                                    ↓
                            [НОВЫЙ СЛОЙ: OfflineRepo]
                                    ↓
                       LocalStore (IndexedDB)  +  SyncQueue
                                                       ↓
                                              SupabaseRepo (онлайн)
```

Текущие `SupabaseActivityRepository`, `SupabaseSessionRepository`, `SupabaseBookRepository` остаются (нужны для синк-воркера). UI получает не их напрямую, а **OfflineRepo-обёртки**, которые реализуют те же интерфейсы (`ActivityRepository`, `SessionRepository`, `BookRepository`).

### Компоненты

**LocalStore** (`src/infrastructure/local/local-store.ts`)
- Обёртка над IndexedDB через библиотеку `idb` (легковесная, типизированная)
- Object stores: `activities`, `sessions`, `reading_details`, `books`, `user_settings`, `pending_writes`, `meta`
- API: `get`, `getAll`, `getByIndex`, `put`, `delete`, `clear` — простые promise-методы
- Индексы: `sessions.user_id`, `sessions.activity_id`, `sessions.date`, `pending_writes.created_at`

**OfflineRepo-обёртки** (`src/infrastructure/offline/`)
- `OfflineSessionRepository`, `OfflineBookRepository`, `OfflineActivityRepository` реализуют существующие port-интерфейсы
- Каждый метод чтения: читает только из LocalStore (без race conditions с UI). Свежесть данных обеспечивается bootstrap pull при логине и ручным pull-to-refresh, не на каждый read.
- Каждый метод записи: пишет оптимистично в LocalStore, кладёт операцию в `pending_writes`, дёргает SyncWorker.

**SyncWorker** (`src/infrastructure/sync/sync-worker.ts`)
- Слушает `online` event, periodic flush каждые 30с при онлайне.
- Берёт `pending_writes` по порядку, отправляет в SupabaseRepo. При успехе — удаляет запись.
- Ретраи: 3 попытки с задержкой 1s/5s/30s. После 3 фейлов — выставляет флаг `syncFailed: true` в meta-store. UI слушает этот флаг.
- При успешном синке после фейла — сбрасывает флаг.

**ConnectionStatus** (`src/presentation/hooks/use-connection-status.ts`)
- Хук возвращает `{ online, syncFailed, pendingCount }`
- Используется в новом компоненте `<SyncBanner />`, который рендерится в `App.tsx` рядом с `<UpdatePrompt />`

**Service Worker (vite-plugin-pwa)** конфиг расширяется:
- Workbox runtime caching для `coverUrl` доменов (litres.ru, picsum, etc.) — стратегия `CacheFirst` с TTL 30 дней
- Кэш images: `images-cache`, max 100 entries

**AppProvider** (`src/presentation/providers/app-provider.tsx`)
- Меняем созданный `SupabaseSessionRepository` на `OfflineSessionRepository(supabaseRepo, localStore, syncWorker)` — те же интерфейсы, прозрачно для UI.

### Поток данных

**Запись (например, старт таймера):**
1. UI вызывает `sessionRepo.save(session)` через хук
2. OfflineSessionRepository: `localStore.put('sessions', session)` — мгновенно
3. OfflineSessionRepository: `localStore.put('pending_writes', { type: 'session.save', payload: session, retries: 0 })`
4. OfflineSessionRepository: `syncWorker.flush()` — non-blocking (не await)
5. Возврат в UI — успех, состояние обновлено
6. SyncWorker (асинхронно): берёт write из очереди, шлёт в Supabase. При успехе — удаляет из очереди.

**Чтение (например, список книг):**
1. UI вызывает `bookRepo.getAll(userId)`
2. OfflineBookRepository: `localStore.getAll('books')` — мгновенно
3. Возврат в UI

**Bootstrap при логине:**
1. После успешного логина — pull всех данных пользователя из Supabase в LocalStore
2. UI рендерится из LocalStore

**Pull-to-refresh:**
- На главной и в библиотеке — жест pull-down вызывает `syncWorker.pull()` который обновляет LocalStore из Supabase. UI получает свежие данные.

### Конфликты

**Стратегия:** last-write-wins по `updated_at` (новое поле во всех таблицах, выставляется клиентом при каждой записи).

**Поведение:**
- **Push (локалка → сервер):** клиент шлёт `upsert` с своим `updated_at`. Сервер всегда принимает. Серверной валидации нет (полагаемся на честность клиента и rare-конфликт).
- **Pull (сервер → локалка):** при bootstrap или pull-to-refresh — серверная версия каждой записи перезаписывает локальную, если `server.updated_at > local.updated_at`. Если локальная новее — не трогаем (значит у нас есть несинкнутая запись в очереди).
- **Удаление:** tombstone-запись в `pending_writes` (`{ type: 'session.delete', sessionId }`), при синке удаляет на сервере. Локальная запись удаляется сразу при операции.

**Сценарий конфликта на single-device:** практически невозможен. Если случится (например, ты правишь книгу на ноуте, жена параллельно на телефоне) — последний кто синкнется победит, второй потеряет своё изменение. Не катастрофа.

### Авторизация и многопользовательность

- LocalStore партиционируется по `user_id`. При логине под другим пользователем — `localStore.clear()` всех stores с предыдущим user_id.
- До логина — LocalStore пустой, обычный flow (логин требует онлайна).

## Изменения в схеме БД

Добавить поле `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` в:
- `activities`
- `activity_sessions`
- `books`
- `reading_details`
- `user_settings`

Без триггера автообновления — клиент сам выставляет `updated_at = new Date().toISOString()` при каждом save. Серверу можно доверять клиентскому времени для conflict-резолва (single-user, single-device — расхождения не критичны).

## Зависимости

- `idb` (^8.0.0) — типизированная обёртка над IndexedDB, ~3KB gzipped
- `vite-plugin-pwa` уже установлен — расширяем workbox конфиг

## Тесты

### Unit (новые)

- `local-store.test.ts` — CRUD операции IndexedDB через fake-indexeddb
- `sync-worker.test.ts` — порядок обработки очереди, ретраи, флаг syncFailed
- `offline-session-repository.test.ts` — оптимистичные записи, чтение из LocalStore

### Integration (расширяются)

Существующие 26 интеграционных тестов запускаются дважды:
1. Против `SupabaseSessionRepository` (как сейчас)
2. Против `OfflineSessionRepository` подключённого к локальной Supabase

Зелёный обоих проходов = локальная и облачная ведут себя одинаково.

### Новые offline-сценарии

- `offline-flow.test.ts`:
  - Disable network → start timer → записано в LocalStore, в pending_writes
  - Enable network → SyncWorker отправил → pending_writes пустой, в БД появилась запись
  - Disable mid-flow (start online, stop offline) → стоп пишется локально, синкается при возврате
  - 3 фейла синка → флаг syncFailed выставлен
  - Успешный синк после фейла → флаг сброшен
  - Конфликт: серверная версия новее → клиентская не перезаписывает
  - Конфликт: клиентская новее → серверная перезаписывается

### Ручная проверка перед готовностью

- DevTools → Network → Offline
- Полный flow: добавить книгу → запустить таймер → пауза → resume → стоп → форма → завершить книгу → рейтинг
- Включить сеть → проверить что всё ушло в Supabase
- Cold reload офлайн → данные на месте, таймер можно стартовать

## Этапы реализации (для writing-plans)

Разбивка на коммиты-этапы для возможности безопасного отката:

1. **Schema migration** — добавить `updated_at` в 5 таблиц (cloud + local docker), обновить schema-cloud.sql, ALTER в проде.
2. **LocalStore** — IndexedDB-обёртка, тесты.
3. **OfflineRepo wrappers** — три репозитория, тесты против тех же 26 интеграционных кейсов.
4. **SyncWorker** — очередь, ретраи, флаг, тесты.
5. **ConnectionStatus + SyncBanner** — UI-индикация фейлов.
6. **Service worker images cache** — workbox config для обложек.
7. **Bootstrap pull + pull-to-refresh** — синк pull всех данных при логине, жест обновления на экранах.
8. **Edge cases** — logout с несинкнутыми, токен протух, multi-user partition.
9. **Manual testing** — все сценарии офлайн.

Между этапами — TS clean + vitest зелёный + интеграционные тесты зелёные. Каждый этап — отдельный коммит, легко откатывается.

## Риски и митигация

| Риск | Митигация |
|------|-----------|
| Существующий функционал ломается | OfflineRepo реализует те же интерфейсы, 26 интеграционных тестов прогоняются против обоих |
| Конфликт данных теряет результаты | Last-write-wins + единственное основное устройство → вероятность около нулевая. Если случится — потеряется одно изменение, не вся история |
| IndexedDB глючит на iOS Safari | `idb` тестирована на всех браузерах, fallback не нужен |
| Очередь pending_writes растёт без сети | Монитор размера в meta, плашка при превышении лимита |
| Service worker криво кэширует обложки | Workbox CacheFirst — fail-safe, при ошибке отдаёт сетевой запрос |

## Что НЕ входит в scope

- Загрузка обложек с устройства (Supabase Storage) — отдельная задача
- Гостевой режим (использование без логина) — есть архитектурный задел, но не активируется
- Push-уведомления о фейле синка — только in-app плашка
- Manual conflict resolution UI — только last-write-wins
- Background sync через Service Worker (нужен для синка когда приложение закрыто) — может быть отдельной задачей
