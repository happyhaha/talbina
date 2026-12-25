import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { bootstrapPull, BootstrapRepos } from './bootstrap-pull'
import { LocalStore } from '@/infrastructure/local/local-store'
import { ActivityData, BookData, SessionData, ReadingDetailsData } from '@/domain/types'

describe('bootstrapPull', () => {
  let store: LocalStore

  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase('talbina')
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
      req.onblocked = () => resolve()
    })
    store = new LocalStore()
    await store.open()
  })

  afterEach(() => store.close())

  function makeRepos(
    overrides: Partial<{
      activities: ActivityData[]
      books: BookData[]
      sessions: SessionData[]
      details: ReadingDetailsData[]
      userSettings: import('@/domain/types').UserSettingsData | null
    }> = {},
  ): BootstrapRepos {
    return {
      activityRepo: {
        getAll: vi.fn().mockResolvedValue(overrides.activities ?? []),
      } as unknown as BootstrapRepos['activityRepo'],
      bookRepo: {
        getAll: vi.fn().mockResolvedValue(overrides.books ?? []),
      } as unknown as BootstrapRepos['bookRepo'],
      sessionRepo: {
        getByDateRange: vi.fn().mockResolvedValue(overrides.sessions ?? []),
        getReadingDetailsByDateRange: vi.fn().mockResolvedValue(overrides.details ?? []),
      } as unknown as BootstrapRepos['sessionRepo'],
      userSettingsRepo: {
        get: vi.fn().mockResolvedValue(overrides.userSettings ?? null),
        save: vi.fn().mockResolvedValue(undefined),
      },
    }
  }

  it('загружает активности и записывает meta.currentUserId', async () => {
    const a = makeActivity('a1', 'u1')
    await bootstrapPull(store, makeRepos({ activities: [a] }), 'u1')
    expect(await store.get('activities', 'a1')).toEqual(a)
    const meta = await store.get('meta', 'currentUserId')
    expect(meta?.value).toBe('u1')
  })

  it('загружает sessions и reading_details', async () => {
    const s = makeSession('s1', 'u1')
    const d = makeDetails('s1', 'b1')
    await bootstrapPull(store, makeRepos({ sessions: [s], details: [d] }), 'u1')
    expect(await store.get('sessions', 's1')).toEqual(s)
    expect(await store.get('reading_details', 's1')).toEqual(d)
  })

  it('загружает книги', async () => {
    const b = makeBook('b1', 'u1')
    await bootstrapPull(store, makeRepos({ books: [b] }), 'u1')
    expect(await store.get('books', 'b1')).toEqual(b)
  })

  it('записывает lastSyncedAt в meta', async () => {
    const before = Date.now()
    await bootstrapPull(store, makeRepos(), 'u1')
    const meta = await store.get('meta', 'lastSyncedAt')
    expect(meta?.value as number).toBeGreaterThanOrEqual(before)
  })

  it('при смене userId очищает старые данные', async () => {
    await store.put('activities', makeActivity('a-old', 'u1'))
    await store.put('meta', { key: 'currentUserId', value: 'u1' })

    await bootstrapPull(
      store,
      makeRepos({ activities: [makeActivity('a-new', 'u2')] }),
      'u2',
    )

    expect(await store.get('activities', 'a-old')).toBeUndefined()
    expect(await store.get('activities', 'a-new')).toBeDefined()
  })

  it('не перезаписывает локальную запись если она новее серверной', async () => {
    const local: ActivityData = {
      ...makeActivity('a1', 'u1'),
      name: 'LOCAL',
      updatedAt: new Date('2026-05-02T00:00:00Z'),
    }
    const remote: ActivityData = {
      ...makeActivity('a1', 'u1'),
      name: 'REMOTE',
      updatedAt: new Date('2026-05-01T00:00:00Z'),
    }
    await store.put('activities', local)
    await store.put('meta', { key: 'currentUserId', value: 'u1' })

    await bootstrapPull(store, makeRepos({ activities: [remote] }), 'u1')

    expect((await store.get('activities', 'a1'))?.name).toBe('LOCAL')
  })

  it('перезаписывает локальную запись если серверная новее', async () => {
    const local: ActivityData = {
      ...makeActivity('a1', 'u1'),
      name: 'LOCAL',
      updatedAt: new Date('2026-04-01T00:00:00Z'),
    }
    const remote: ActivityData = {
      ...makeActivity('a1', 'u1'),
      name: 'REMOTE',
      updatedAt: new Date('2026-05-01T00:00:00Z'),
    }
    await store.put('activities', local)
    await store.put('meta', { key: 'currentUserId', value: 'u1' })

    await bootstrapPull(store, makeRepos({ activities: [remote] }), 'u1')

    expect((await store.get('activities', 'a1'))?.name).toBe('REMOTE')
  })

  it('просто вставляет если локальной записи нет', async () => {
    const remote = makeActivity('a-new', 'u1')
    await bootstrapPull(store, makeRepos({ activities: [remote] }), 'u1')
    expect(await store.get('activities', 'a-new')).toEqual(remote)
  })

  it('удаляет локальные записи, удалённые на сервере, когда pending_writes пуст', async () => {
    await store.put('meta', { key: 'currentUserId', value: 'u1' })
    await store.put('books', makeBook('b-deleted', 'u1'))
    await store.put('books', makeBook('b-kept', 'u1'))
    await store.put('sessions', makeSession('s-deleted', 'u1'))
    await store.put('reading_details', makeDetails('s-deleted', 'b-deleted'))

    await bootstrapPull(
      store,
      makeRepos({ books: [makeBook('b-kept', 'u1')], sessions: [], details: [] }),
      'u1',
    )

    expect(await store.get('books', 'b-deleted')).toBeUndefined()
    expect(await store.get('books', 'b-kept')).toBeDefined()
    expect(await store.get('sessions', 's-deleted')).toBeUndefined()
    expect(await store.get('reading_details', 's-deleted')).toBeUndefined()
  })

  it('не удаляет локальные записи, пока pending_writes не пуст', async () => {
    await store.put('meta', { key: 'currentUserId', value: 'u1' })
    await store.put('books', makeBook('b-local-new', 'u1'))
    await store.put('pending_writes', {
      id: 'pw-1',
      type: 'book.save',
      payload: makeBook('b-local-new', 'u1'),
      createdAt: 1,
      retries: 0,
      lastError: null,
    })

    await bootstrapPull(store, makeRepos({ books: [] }), 'u1')

    expect(await store.get('books', 'b-local-new')).toBeDefined()
  })

  it('запрашивает полную историю сессий без обрезки по 1 году и с удалёнными записями', async () => {
    const repos = makeRepos()
    await bootstrapPull(store, repos, 'u1')
    expect(repos.sessionRepo.getByDateRange).toHaveBeenCalledWith('u1', '2000-01-01', '2099-12-31', true)
    expect(repos.sessionRepo.getReadingDetailsByDateRange).toHaveBeenCalledWith('u1', '2000-01-01', '2099-12-31', true)
  })
})

function makeActivity(id: string, userId: string): ActivityData {
  return {
    id,
    userId,
    name: 'X',
    icon: '',
    color: null,
    type: 'basic',
    isSystem: false,
    createdAt: new Date('2026-01-01'),
    archivedAt: null,
    updatedAt: new Date('2026-01-01'),
  }
}

function makeBook(id: string, userId: string): BookData {
  return {
    id,
    userId,
    title: 't',
    author: null,
    totalPages: null,
    initialPage: 0,
    currentPage: 0,
    coverUrl: null,
    status: 'reading',
    createdAt: new Date('2026-01-01'),
    finishedAt: null,
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    updatedAt: new Date('2026-01-01'),
  }
}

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
