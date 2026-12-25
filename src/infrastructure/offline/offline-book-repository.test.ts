import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { OfflineBookRepository } from './offline-book-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { DB_NAME } from '@/infrastructure/local/schema'
import { BookData, BookStatus } from '@/domain/types'

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

describe('OfflineBookRepository', () => {
  let store: LocalStore
  let sync: SyncWorker
  let repo: OfflineBookRepository

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
    sync = new SyncWorker(store, {})
    sync.flush = vi.fn().mockResolvedValue(undefined)
    repo = new OfflineBookRepository(store, sync)
  })

  afterEach(() => {
    store.close()
  })

  it('save кладёт книгу в LocalStore и ставит pending_write', async () => {
    const b = makeBook('b1', 'u1')
    await repo.save(b)
    expect(await store.get('books', 'b1')).toEqual(b)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('book.save')
    expect(pending[0].payload).toEqual(b)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('update пишет в LocalStore и ставит pending_write book.update', async () => {
    const b = makeBook('b1', 'u1')
    await store.put('books', b)
    const updated: BookData = { ...b, title: 'Новое название' }
    await repo.update(updated)
    expect(await store.get('books', 'b1')).toEqual(updated)
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('book.update')
    expect(pending[0].payload).toEqual(updated)
    expect(sync.flush).toHaveBeenCalled()
  })

  it('delete удаляет книгу, её reading_details и sessions и ставит tombstone с id', async () => {
    const b = makeBook('b1', 'u1')
    await store.put('books', b)
    await store.put('sessions', {
      id: 's1',
      userId: 'u1',
      activityId: null,
      startedAt: new Date('2026-05-01T10:00:00Z'),
      stoppedAt: new Date('2026-05-01T10:30:00Z'),
      durationMs: 30 * 60000,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-05-01',
      deletedAt: null,
      updatedAt: new Date('2026-05-01T10:30:00Z'),
    })
    await store.put('reading_details', {
      sessionId: 's1',
      bookId: 'b1',
      startPage: 0,
      endPage: 20,
      comment: null,
      updatedAt: new Date('2026-05-01T10:00:00Z'),
    })
    await store.put('reading_details', {
      sessionId: 's2',
      bookId: 'b2',
      startPage: 0,
      endPage: 30,
      comment: null,
      updatedAt: new Date('2026-05-01T10:00:00Z'),
    })
    await repo.delete('b1')
    expect(await store.get('books', 'b1')).toBeUndefined()
    expect(await store.get('reading_details', 's1')).toBeUndefined()
    expect(await store.get('sessions', 's1')).toBeUndefined()
    expect(await store.get('reading_details', 's2')).toBeDefined()
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('book.delete')
    expect(pending[0].payload).toBe('b1')
    expect(sync.flush).toHaveBeenCalled()
  })

  it('updateCoverUrl обновляет coverUrl и updatedAt, ставит pending_write', async () => {
    const b = makeBook('b1', 'u1')
    await store.put('books', b)
    const before = Date.now()
    await repo.updateCoverUrl('b1', 'https://example.com/cover.jpg')
    const after = Date.now()

    const stored = await store.get('books', 'b1')
    expect(stored?.coverUrl).toBe('https://example.com/cover.jpg')
    expect(stored?.updatedAt.getTime()).toBeGreaterThanOrEqual(before)
    expect(stored?.updatedAt.getTime()).toBeLessThanOrEqual(after)

    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('book.updateCoverUrl')
    const payload = pending[0].payload as {
      bookId: string
      coverUrl: string
      updatedAt: Date
    }
    expect(payload.bookId).toBe('b1')
    expect(payload.coverUrl).toBe('https://example.com/cover.jpg')
    expect(payload.updatedAt.getTime()).toBe(stored?.updatedAt.getTime())
    expect(sync.flush).toHaveBeenCalled()
  })

  it('updateCoverUrl бросает ошибку если книги нет', async () => {
    await expect(repo.updateCoverUrl('missing', 'x')).rejects.toThrow(
      /not found/,
    )
    const pending = await store.getAll('pending_writes')
    expect(pending).toHaveLength(0)
  })

  it('getAll возвращает книги пользователя', async () => {
    await store.put('books', makeBook('b1', 'u1'))
    await store.put('books', makeBook('b2', 'u1'))
    await store.put('books', makeBook('b3', 'u2'))
    const got = await repo.getAll('u1')
    expect(got.map((b) => b.id).sort()).toEqual(['b1', 'b2'])
  })

  it('getById читает из LocalStore', async () => {
    const b = makeBook('b1', 'u1')
    await store.put('books', b)
    expect(await repo.getById('b1')).toEqual(b)
  })

  it('getById возвращает null если нет', async () => {
    expect(await repo.getById('missing')).toBeNull()
  })

  it('getByStatus фильтрует по статусу', async () => {
    await store.put('books', { ...makeBook('b1', 'u1'), status: 'reading' })
    await store.put('books', { ...makeBook('b2', 'u1'), status: 'finished' })
    await store.put('books', { ...makeBook('b3', 'u1'), status: 'reading' })
    await store.put('books', { ...makeBook('b4', 'u2'), status: 'reading' })
    const reading = await repo.getByStatus('u1', 'reading')
    expect(reading.map((b) => b.id).sort()).toEqual(['b1', 'b3'])
    const finished = await repo.getByStatus('u1', 'finished')
    expect(finished.map((b) => b.id)).toEqual(['b2'])
  })
})

function makeBook(
  id: string,
  userId: string,
  status: BookStatus = 'reading',
): BookData {
  return {
    id,
    userId,
    title: 'Book ' + id,
    author: 'Author',
    totalPages: 200,
    initialPage: 0,
    currentPage: 0,
    coverUrl: null,
    status,
    createdAt: new Date('2026-05-01T10:00:00Z'),
    finishedAt: null,
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    deletedAt: null,
    updatedAt: new Date('2026-05-01T10:00:00Z'),
  }
}
