import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { OfflineUserSettingsRepository } from './offline-user-settings-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { DB_NAME } from '@/infrastructure/local/schema'
import { UserSettingsData } from '@/domain/types'

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

function makeSettings(userId: string, overrides: Partial<UserSettingsData> = {}): UserSettingsData {
  return {
    userId,
    welcomeSeen: false,
    dismissedHints: [],
    createdAt: new Date('2026-05-01T10:00:00Z'),
    updatedAt: new Date('2026-05-01T10:00:00Z'),
    ...overrides,
  }
}

describe('OfflineUserSettingsRepository', () => {
  let store: LocalStore
  let sync: SyncWorker
  let repo: OfflineUserSettingsRepository

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
    sync = new SyncWorker(store, {})
    sync.flush = vi.fn().mockResolvedValue(undefined)
    repo = new OfflineUserSettingsRepository(store, sync)
  })

  afterEach(() => {
    store.close()
  })

  it('get возвращает null если настроек нет', async () => {
    expect(await repo.get('u1')).toBeNull()
  })

  it('save кладёт настройки в LocalStore и ставит pending_write', async () => {
    const s = makeSettings('u1', { welcomeSeen: true, dismissedHints: ['onboarding'] })
    await repo.save(s)

    const stored = await store.get('user_settings', 'u1')
    expect(stored).toEqual(s)

    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('userSettings.save')
    expect(pending[0].payload).toEqual(s)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('get round-trip after save', async () => {
    const s = makeSettings('u1', { welcomeSeen: true })
    await repo.save(s)
    expect(await repo.get('u1')).toEqual(s)
  })

  it('save затирает предыдущие настройки того же пользователя', async () => {
    const s1 = makeSettings('u1', { welcomeSeen: false, dismissedHints: [] })
    await repo.save(s1)
    const s2 = makeSettings('u1', {
      welcomeSeen: true,
      dismissedHints: ['hint1'],
      updatedAt: new Date('2026-05-02T10:00:00Z'),
    })
    await repo.save(s2)

    const stored = await store.get('user_settings', 'u1')
    expect(stored).toEqual(s2)
  })

  it('IndexedDB upgrade с версии 1 создаёт user_settings store', async () => {
    // Close current store
    store.close()
    await deleteDb()

    // Open at version 1 with the legacy schema (no user_settings store)
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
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
        const pendingWrites = db.createObjectStore('pending_writes', { keyPath: 'id' })
        pendingWrites.createIndex('by-created-at', 'createdAt')
        db.createObjectStore('meta', { keyPath: 'key' })
      }
      req.onsuccess = () => {
        req.result.close()
        resolve()
      }
      req.onerror = () => reject(req.error)
    })

    // Now reopen at version 2 via LocalStore
    store = new LocalStore()
    await store.open()
    repo = new OfflineUserSettingsRepository(store, sync)

    const s = makeSettings('u1', { welcomeSeen: true })
    await repo.save(s)
    expect(await repo.get('u1')).toEqual(s)
  })
})
