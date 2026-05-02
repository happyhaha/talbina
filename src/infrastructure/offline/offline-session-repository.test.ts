import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { OfflineSessionRepository } from './offline-session-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { DB_NAME } from '@/infrastructure/local/schema'
import { SessionData, ReadingDetailsData } from '@/domain/types'

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

describe('OfflineSessionRepository', () => {
  let store: LocalStore
  let sync: SyncWorker
  let repo: OfflineSessionRepository

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
    sync = new SyncWorker(store, {})
    sync.flush = vi.fn().mockResolvedValue(undefined)
    repo = new OfflineSessionRepository(store, sync)
  })

  afterEach(() => {
    store.close()
  })

  it('save кладёт сессию в LocalStore и ставит pending_write', async () => {
    const s = makeSession('s1', 'u1')
    await repo.save(s)
    expect(await store.get('sessions', 's1')).toEqual(s)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('session.save')
    expect(pending[0].payload).toEqual(s)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('save оптимистично пишет без обращения к сети', async () => {
    await repo.save(makeSession('s1', 'u1'))
    expect(await store.get('sessions', 's1')).toBeDefined()
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
  })

  it('getActive возвращает сессию с stoppedAt=null', async () => {
    const active = makeSession('s1', 'u1')
    const stopped: SessionData = { ...makeSession('s2', 'u1'), stoppedAt: new Date() }
    await store.put('sessions', active)
    await store.put('sessions', stopped)
    expect(await repo.getActive('u1')).toEqual(active)
  })

  it('getActive возвращает null если активной нет', async () => {
    const stopped: SessionData = { ...makeSession('s1', 'u1'), stoppedAt: new Date() }
    await store.put('sessions', stopped)
    expect(await repo.getActive('u1')).toBeNull()
  })

  it('getById читает из LocalStore', async () => {
    const s = makeSession('s1', 'u1')
    await store.put('sessions', s)
    expect(await repo.getById('s1')).toEqual(s)
  })

  it('getById возвращает null если нет', async () => {
    expect(await repo.getById('missing')).toBeNull()
  })

  it('delete удаляет sessions и reading_details, ставит tombstone', async () => {
    const s = makeSession('s1', 'u1')
    await store.put('sessions', s)
    await store.put('reading_details', makeDetails('s1', 'b1'))
    await repo.delete('s1')
    expect(await store.get('sessions', 's1')).toBeUndefined()
    expect(await store.get('reading_details', 's1')).toBeUndefined()
    const pending = await store.getAll('pending_writes')
    const tomb = pending.find((p) => p.type === 'session.delete')
    expect(tomb?.payload).toBe('s1')
    expect(sync.flush).toHaveBeenCalled()
  })

  it('saveReadingDetails оптимистично пишет и ставит pending_write', async () => {
    const d = makeDetails('s1', 'b1')
    await repo.saveReadingDetails(d)
    expect(await store.get('reading_details', 's1')).toEqual(d)
    const pending = await store.getAll('pending_writes')
    expect(pending.some((p) => p.type === 'session.saveReadingDetails')).toBe(true)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('getReadingDetails читает из LocalStore', async () => {
    const d = makeDetails('s1', 'b1')
    await store.put('reading_details', d)
    expect(await repo.getReadingDetails('s1')).toEqual(d)
  })

  it('getReadingDetails возвращает null если нет', async () => {
    expect(await repo.getReadingDetails('missing')).toBeNull()
  })

  it('getByDateRange фильтрует по userId и диапазону дат', async () => {
    await store.put('sessions', { ...makeSession('s1', 'u1'), date: '2026-05-01' })
    await store.put('sessions', { ...makeSession('s2', 'u1'), date: '2026-05-02' })
    await store.put('sessions', { ...makeSession('s3', 'u1'), date: '2026-04-30' })
    await store.put('sessions', { ...makeSession('s4', 'u2'), date: '2026-05-01' })
    const got = await repo.getByDateRange('u1', '2026-05-01', '2026-05-02')
    expect(got.map((s) => s.id).sort()).toEqual(['s1', 's2'])
  })

  it('getByActivity фильтрует по activityId и диапазону', async () => {
    await store.put('sessions', { ...makeSession('s1', 'u1'), activityId: 'a1', date: '2026-05-01' })
    await store.put('sessions', { ...makeSession('s2', 'u1'), activityId: 'a2', date: '2026-05-01' })
    const got = await repo.getByActivity('a1', '2026-04-01', '2026-06-01')
    expect(got.map((s) => s.id)).toEqual(['s1'])
  })

  it('getReadingDetailsByDateRange возвращает details для сессий пользователя в диапазоне', async () => {
    await store.put('sessions', { ...makeSession('s1', 'u1'), date: '2026-05-01' })
    await store.put('sessions', { ...makeSession('s2', 'u1'), date: '2026-05-02' })
    await store.put('sessions', { ...makeSession('s3', 'u2'), date: '2026-05-01' })
    await store.put('reading_details', makeDetails('s1', 'b1'))
    await store.put('reading_details', makeDetails('s2', 'b1'))
    await store.put('reading_details', makeDetails('s3', 'b1'))
    const got = await repo.getReadingDetailsByDateRange('u1', '2026-05-01', '2026-05-02')
    expect(got.map((d) => d.sessionId).sort()).toEqual(['s1', 's2'])
  })
})

function makeSession(id: string, userId: string): SessionData {
  return {
    id,
    userId,
    activityId: 'a1',
    startedAt: new Date('2026-05-01T10:00:00Z'),
    stoppedAt: null,
    durationMs: null,
    pausedAt: null,
    totalPausedMs: 0,
    date: '2026-05-01',
    updatedAt: new Date('2026-05-01T10:00:00Z'),
  }
}

function makeDetails(sessionId: string, bookId: string): ReadingDetailsData {
  return {
    sessionId,
    bookId,
    startPage: 10,
    endPage: null,
    comment: null,
    updatedAt: new Date('2026-05-01T10:00:00Z'),
  }
}
