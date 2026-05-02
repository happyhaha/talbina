import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { OfflineActivityRepository } from './offline-activity-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { DB_NAME } from '@/infrastructure/local/schema'
import { ActivityData } from '@/domain/types'

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

describe('OfflineActivityRepository', () => {
  let store: LocalStore
  let sync: SyncWorker
  let repo: OfflineActivityRepository

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
    sync = new SyncWorker(store, {})
    sync.flush = vi.fn().mockResolvedValue(undefined)
    repo = new OfflineActivityRepository(store, sync)
  })

  afterEach(() => {
    store.close()
  })

  it('save кладёт занятие в LocalStore и ставит pending_write', async () => {
    const a = makeActivity('a1', 'u1')
    await repo.save(a)
    expect(await store.get('activities', 'a1')).toEqual(a)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('activity.save')
    expect(pending[0].payload).toEqual(a)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('delete удаляет занятие и ставит tombstone с id', async () => {
    const a = makeActivity('a1', 'u1')
    await store.put('activities', a)
    await repo.delete('a1')
    expect(await store.get('activities', 'a1')).toBeUndefined()
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('activity.delete')
    expect(pending[0].payload).toBe('a1')
    expect(sync.flush).toHaveBeenCalled()
  })

  it('archive проставляет archivedAt и updatedAt, ставит pending_write', async () => {
    const a = makeActivity('a1', 'u1')
    await store.put('activities', a)
    const before = Date.now()
    await repo.archive('a1')
    const after = Date.now()

    const stored = await store.get('activities', 'a1')
    expect(stored?.archivedAt).toBeInstanceOf(Date)
    expect(stored?.archivedAt?.getTime()).toBeGreaterThanOrEqual(before)
    expect(stored?.archivedAt?.getTime()).toBeLessThanOrEqual(after)
    expect(stored?.updatedAt.getTime()).toBe(stored?.archivedAt?.getTime())

    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('activity.archive')
    const payload = pending[0].payload as {
      id: string
      archivedAt: Date
      updatedAt: Date
    }
    expect(payload.id).toBe('a1')
    expect(payload.archivedAt.getTime()).toBe(stored?.archivedAt?.getTime())
    expect(payload.updatedAt.getTime()).toBe(stored?.updatedAt.getTime())
    expect(sync.flush).toHaveBeenCalled()
  })

  it('archive бросает ошибку если занятия нет', async () => {
    await expect(repo.archive('missing')).rejects.toThrow(/not found/)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(0)
  })

  it('unarchive сбрасывает archivedAt в null и обновляет updatedAt', async () => {
    const archived: ActivityData = {
      ...makeActivity('a1', 'u1'),
      archivedAt: new Date('2026-04-01T00:00:00Z'),
    }
    await store.put('activities', archived)
    const before = Date.now()
    await repo.unarchive('a1')
    const after = Date.now()

    const stored = await store.get('activities', 'a1')
    expect(stored?.archivedAt).toBeNull()
    expect(stored?.updatedAt.getTime()).toBeGreaterThanOrEqual(before)
    expect(stored?.updatedAt.getTime()).toBeLessThanOrEqual(after)

    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('activity.unarchive')
    const payload = pending[0].payload as { id: string; updatedAt: Date }
    expect(payload.id).toBe('a1')
    expect(payload.updatedAt.getTime()).toBe(stored?.updatedAt.getTime())
    expect(sync.flush).toHaveBeenCalled()
  })

  it('unarchive бросает ошибку если занятия нет', async () => {
    await expect(repo.unarchive('missing')).rejects.toThrow(/not found/)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(0)
  })

  it('getAll возвращает занятия пользователя', async () => {
    await store.put('activities', makeActivity('a1', 'u1'))
    await store.put('activities', makeActivity('a2', 'u1'))
    await store.put('activities', makeActivity('a3', 'u2'))
    const got = await repo.getAll('u1')
    expect(got.map((a) => a.id).sort()).toEqual(['a1', 'a2'])
  })

  it('getById читает из LocalStore', async () => {
    const a = makeActivity('a1', 'u1')
    await store.put('activities', a)
    expect(await repo.getById('a1')).toEqual(a)
  })

  it('getById возвращает null если нет', async () => {
    expect(await repo.getById('missing')).toBeNull()
  })
})

function makeActivity(id: string, userId: string): ActivityData {
  return {
    id,
    userId,
    name: 'Activity ' + id,
    icon: 'book',
    color: '#FF0000',
    type: 'basic',
    isSystem: false,
    createdAt: new Date('2026-05-01T10:00:00Z'),
    archivedAt: null,
    updatedAt: new Date('2026-05-01T10:00:00Z'),
  }
}
