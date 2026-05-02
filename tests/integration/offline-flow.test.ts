import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createDispatchers } from '@/infrastructure/sync/dispatchers'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'
import { OfflineSessionRepository } from '@/infrastructure/offline/offline-session-repository'
import { OfflineBookRepository } from '@/infrastructure/offline/offline-book-repository'
import { OfflineActivityRepository } from '@/infrastructure/offline/offline-activity-repository'
import {
  sessionRepo,
  bookRepo,
  activityRepo,
  setupTestUser,
  teardownTestUser,
  cleanupTestData,
  getTestUserId,
} from './helpers'
import { SessionData, BookData, ActivityData } from '@/domain/types'

// Offline-репо вызывают void sync.flush() (fire-and-forget). Если повторно
// дернуть sync.flush() пока первый ещё бежит — он выйдет сразу из-за гарда
// flushing. Поэтому ждём пока не будет ни pending_writes, ни активного flush.
async function waitForSync(store: LocalStore, sync: SyncWorker, maxMs = 5000) {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    await sync.flush()
    const pending = await store.getAll('pending_writes')
    if (pending.length === 0) return
    if (pending.every((p) => p.retries >= 3)) return
    await new Promise((r) => setTimeout(r, 20))
  }
  throw new Error('waitForSync: timeout')
}

describe('offline-flow', () => {
  let store: LocalStore
  let sync: SyncWorker
  let offlineSession: OfflineSessionRepository
  let offlineBook: OfflineBookRepository
  let offlineActivity: OfflineActivityRepository
  let userId: string

  beforeAll(async () => {
    await setupTestUser()
    userId = getTestUserId()
  })

  afterAll(async () => {
    await teardownTestUser()
  })

  beforeEach(async () => {
    await cleanupTestData()
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase('talbina')
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
      req.onblocked = () => resolve()
    })
    store = new LocalStore()
    await store.open()

    const dispatchers = createDispatchers({ sessionRepo, bookRepo, activityRepo })
    sync = new SyncWorker(store, dispatchers)
    offlineSession = new OfflineSessionRepository(store, sync)
    offlineBook = new OfflineBookRepository(store, sync)
    offlineActivity = new OfflineActivityRepository(store, sync)
  })

  afterEach(async () => {
    // Дать любому fire-and-forget flush в офлайн-репо успеть завершиться
    // прежде чем закрыть store, иначе будет Unhandled Rejection.
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 10))
      await sync.flush().catch(() => {})
      const pending = await store.getAll('pending_writes').catch(() => [])
      if (pending.length === 0 || pending.every((p) => p.retries >= 3)) break
    }
    store.close()
  })

  it('сессия сохранённая офлайн уходит в Supabase после flush', async () => {
    const activity: ActivityData = {
      id: crypto.randomUUID(),
      userId,
      name: 'Test',
      icon: '📚',
      color: null,
      type: 'reading',
      isSystem: false,
      createdAt: new Date(),
      archivedAt: null,
      updatedAt: new Date(),
    }
    await activityRepo.save(activity)

    const session: SessionData = {
      id: crypto.randomUUID(),
      userId,
      activityId: activity.id,
      startedAt: new Date(),
      stoppedAt: null,
      durationMs: null,
      pausedAt: null,
      totalPausedMs: 0,
      date: new Date().toISOString().slice(0, 10),
      updatedAt: new Date(),
    }

    await offlineSession.save(session)

    await waitForSync(store, sync)

    expect(await store.getAll('pending_writes')).toHaveLength(0)
    const fromServer = await sessionRepo.getById(session.id)
    expect(fromServer?.id).toBe(session.id)
    expect(fromServer?.userId).toBe(userId)
  })

  it('книга сохранённая офлайн уходит в Supabase после flush', async () => {
    const book: BookData = {
      id: crypto.randomUUID(),
      userId,
      title: 'Test Book',
      author: null,
      totalPages: null,
      initialPage: 0,
      coverUrl: null,
      status: 'reading',
      createdAt: new Date(),
      finishedAt: null,
      rating: null,
      readMonth: null,
      readYear: null,
      note: null,
      updatedAt: new Date(),
    }

    await offlineBook.save(book)
    await waitForSync(store, sync)

    const fromServer = await bookRepo.getById(book.id)
    expect(fromServer?.id).toBe(book.id)
    expect(fromServer?.title).toBe('Test Book')
  })

  it('активность сохранённая офлайн уходит в Supabase после flush', async () => {
    const activity: ActivityData = {
      id: crypto.randomUUID(),
      userId,
      name: 'Меди',
      icon: '🧘',
      color: '#abc',
      type: 'basic',
      isSystem: false,
      createdAt: new Date(),
      archivedAt: null,
      updatedAt: new Date(),
    }
    await offlineActivity.save(activity)
    await waitForSync(store, sync)
    const fromServer = await activityRepo.getById(activity.id)
    expect(fromServer?.id).toBe(activity.id)
    expect(fromServer?.name).toBe('Меди')
  })

  it('tombstone-удаление сессии действительно удаляет в Supabase', async () => {
    const activity: ActivityData = {
      id: crypto.randomUUID(),
      userId,
      name: 'X',
      icon: '',
      color: null,
      type: 'reading',
      isSystem: false,
      createdAt: new Date(),
      archivedAt: null,
      updatedAt: new Date(),
    }
    await activityRepo.save(activity)

    const session: SessionData = {
      id: crypto.randomUUID(),
      userId,
      activityId: activity.id,
      startedAt: new Date(),
      stoppedAt: null,
      durationMs: null,
      pausedAt: null,
      totalPausedMs: 0,
      date: new Date().toISOString().slice(0, 10),
      updatedAt: new Date(),
    }
    await sessionRepo.save(session)
    await store.put('sessions', session)

    await offlineSession.delete(session.id)
    await waitForSync(store, sync)

    expect(await sessionRepo.getById(session.id)).toBeNull()
  })

  it('3 фейла подряд → syncFailed=true', async () => {
    const failingDispatchers = {
      'session.save': vi.fn().mockRejectedValue(new Error('network')),
    }
    sync = new SyncWorker(store, failingDispatchers as never)

    const fakeSession: SessionData = {
      id: crypto.randomUUID(),
      userId,
      activityId: 'invalid',
      startedAt: new Date(),
      stoppedAt: null,
      durationMs: null,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-05-02',
      updatedAt: new Date(),
    }
    await store.put('pending_writes', createPendingWrite('session.save', fakeSession))

    await sync.flush()
    expect(await sync.getSyncFailed()).toBe(false)
    await sync.flush()
    expect(await sync.getSyncFailed()).toBe(false)
    await sync.flush()
    expect(await sync.getSyncFailed()).toBe(true)
  })

  it('успешный синк после фейлов сбрасывает syncFailed', async () => {
    await store.put('meta', { key: 'syncFailed', value: true })

    const activity: ActivityData = {
      id: crypto.randomUUID(),
      userId,
      name: 'X',
      icon: '',
      color: null,
      type: 'basic',
      isSystem: false,
      createdAt: new Date(),
      archivedAt: null,
      updatedAt: new Date(),
    }
    await offlineActivity.save(activity)

    await waitForSync(store, sync)
    expect(await sync.getSyncFailed()).toBe(false)
  })

  it('reading_details сохраняется офлайн и уходит в Supabase', async () => {
    const activity: ActivityData = {
      id: crypto.randomUUID(),
      userId,
      name: 'X',
      icon: '',
      color: null,
      type: 'reading',
      isSystem: false,
      createdAt: new Date(),
      archivedAt: null,
      updatedAt: new Date(),
    }
    const book: BookData = {
      id: crypto.randomUUID(),
      userId,
      title: 'B',
      author: null,
      totalPages: null,
      initialPage: 0,
      coverUrl: null,
      status: 'reading',
      createdAt: new Date(),
      finishedAt: null,
      rating: null,
      readMonth: null,
      readYear: null,
      note: null,
      updatedAt: new Date(),
    }
    const session: SessionData = {
      id: crypto.randomUUID(),
      userId,
      activityId: activity.id,
      startedAt: new Date(),
      stoppedAt: null,
      durationMs: null,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-05-02',
      updatedAt: new Date(),
    }
    await activityRepo.save(activity)
    await bookRepo.save(book)
    await sessionRepo.save(session)

    await offlineSession.saveReadingDetails({
      sessionId: session.id,
      bookId: book.id,
      startPage: 10,
      endPage: 20,
      comment: 'good',
      updatedAt: new Date(),
    })
    await waitForSync(store, sync)

    const fromServer = await sessionRepo.getReadingDetails(session.id)
    expect(fromServer?.startPage).toBe(10)
    expect(fromServer?.endPage).toBe(20)
    expect(fromServer?.comment).toBe('good')
  })
})
