import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { LocalStore } from './local-store'
import { DB_NAME } from './schema'
import type { ActivityData, SessionData, BookData } from '@/domain/types'

function makeActivity(overrides: Partial<ActivityData> = {}): ActivityData {
  return {
    id: 'a1',
    userId: 'u1',
    name: 'Чтение',
    icon: 'book',
    color: '#FFB6C1',
    type: 'reading',
    isSystem: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    archivedAt: null,
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }
}

function makeSession(overrides: Partial<SessionData> = {}): SessionData {
  return {
    id: 's1',
    userId: 'u1',
    activityId: 'a1',
    startedAt: new Date('2026-01-01T10:00:00Z'),
    stoppedAt: new Date('2026-01-01T11:00:00Z'),
    durationMs: 3_600_000,
    pausedAt: null,
    totalPausedMs: 0,
    date: '2026-01-01',
    updatedAt: new Date('2026-01-01T11:00:00Z'),
    ...overrides,
  }
}

function makeBook(overrides: Partial<BookData> = {}): BookData {
  return {
    id: 'b1',
    userId: 'u1',
    title: 'Война и мир',
    author: 'Толстой',
    totalPages: 1200,
    initialPage: 0,
    currentPage: 0,
    coverUrl: null,
    status: 'reading',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    finishedAt: null,
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }
}

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

describe('LocalStore', () => {
  let store: LocalStore

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
  })

  afterEach(() => {
    store.close()
  })

  it('put + get round-trip for an activity', async () => {
    const activity = makeActivity()
    await store.put('activities', activity)
    const loaded = await store.get('activities', activity.id)
    expect(loaded).toEqual(activity)
  })

  it('get returns undefined for missing key', async () => {
    const loaded = await store.get('activities', 'does-not-exist')
    expect(loaded).toBeUndefined()
  })

  it('getAll returns all records in a store', async () => {
    await store.put('activities', makeActivity({ id: 'a1' }))
    await store.put('activities', makeActivity({ id: 'a2' }))
    await store.put('activities', makeActivity({ id: 'a3' }))
    const all = await store.getAll('activities')
    expect(all).toHaveLength(3)
    expect(all.map(a => a.id).sort()).toEqual(['a1', 'a2', 'a3'])
  })

  it('getByIndex filters activities by-user', async () => {
    await store.put('activities', makeActivity({ id: 'a1', userId: 'u1' }))
    await store.put('activities', makeActivity({ id: 'a2', userId: 'u2' }))
    await store.put('activities', makeActivity({ id: 'a3', userId: 'u1' }))
    const u1 = await store.getByIndex('activities', 'by-user', 'u1')
    expect(u1.map(a => a.id).sort()).toEqual(['a1', 'a3'])
  })

  it('getByIndex filters sessions by-date', async () => {
    await store.put('sessions', makeSession({ id: 's1', date: '2026-01-01' }))
    await store.put('sessions', makeSession({ id: 's2', date: '2026-01-02' }))
    await store.put('sessions', makeSession({ id: 's3', date: '2026-01-01' }))
    const day = await store.getByIndex('sessions', 'by-date', '2026-01-01')
    expect(day.map(s => s.id).sort()).toEqual(['s1', 's3'])
  })

  it('getByIndex filters books by-status', async () => {
    await store.put('books', makeBook({ id: 'b1', status: 'reading' }))
    await store.put('books', makeBook({ id: 'b2', status: 'finished' }))
    await store.put('books', makeBook({ id: 'b3', status: 'reading' }))
    const reading = await store.getByIndex('books', 'by-status', 'reading')
    expect(reading.map(b => b.id).sort()).toEqual(['b1', 'b3'])
  })

  it('delete removes a record', async () => {
    await store.put('activities', makeActivity({ id: 'a1' }))
    await store.delete('activities', 'a1')
    const loaded = await store.get('activities', 'a1')
    expect(loaded).toBeUndefined()
  })

  it('clear empties one store but leaves others', async () => {
    await store.put('activities', makeActivity({ id: 'a1' }))
    await store.put('books', makeBook({ id: 'b1' }))
    await store.clear('activities')
    expect(await store.getAll('activities')).toHaveLength(0)
    expect(await store.getAll('books')).toHaveLength(1)
  })

  it('clearAll empties all stores', async () => {
    await store.put('activities', makeActivity({ id: 'a1' }))
    await store.put('sessions', makeSession({ id: 's1' }))
    await store.put('books', makeBook({ id: 'b1' }))
    await store.put('reading_details', {
      sessionId: 's1',
      bookId: 'b1',
      startPage: 1,
      endPage: 10,
      comment: null,
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    })
    await store.put('pending_writes', {
      id: 'pw1',
      type: 'session.save',
      payload: {},
      createdAt: 1,
      retries: 0,
      lastError: null,
    })
    await store.put('meta', { key: 'lastSync', value: 123 })

    await store.clearAll()

    expect(await store.getAll('activities')).toHaveLength(0)
    expect(await store.getAll('sessions')).toHaveLength(0)
    expect(await store.getAll('books')).toHaveLength(0)
    expect(await store.getAll('reading_details')).toHaveLength(0)
    expect(await store.getAll('pending_writes')).toHaveLength(0)
    expect(await store.getAll('meta')).toHaveLength(0)
  })

  it('notifies subscribers on put, delete, clear, and clearAll and stops after unsubscribe', async () => {
    const events: string[] = []
    const unsubscribe = store.subscribe((name) => events.push(name))

    await store.put('books', makeBook({ id: 'b1' }))
    await store.delete('books', 'b1')
    await store.clear('activities')
    await store.clearAll()

    expect(events).toEqual(['books', 'books', 'activities', '*'])

    unsubscribe()
    await store.put('books', makeBook({ id: 'b2' }))
    expect(events).toHaveLength(4)
  })
})
