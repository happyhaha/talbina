import { describe, it, expect, vi } from 'vitest'
import { createDispatchers, SyncRepos } from './dispatchers'

function makeRepos(): SyncRepos {
  return {
    sessionRepo: {
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      saveReadingDetails: vi.fn().mockResolvedValue(undefined),
      getActive: vi.fn(),
      getById: vi.fn(),
      getByDateRange: vi.fn(),
      getByActivity: vi.fn(),
      getReadingDetails: vi.fn(),
      getReadingDetailsByDateRange: vi.fn(),
    },
    bookRepo: {
      save: vi.fn().mockResolvedValue(undefined),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      updateCoverUrl: vi.fn().mockResolvedValue(undefined),
      getAll: vi.fn(),
      getByStatus: vi.fn(),
      getById: vi.fn(),
    },
    activityRepo: {
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      archive: vi.fn().mockResolvedValue(undefined),
      unarchive: vi.fn().mockResolvedValue(undefined),
      getAll: vi.fn(),
      getById: vi.fn(),
    },
    userSettingsRepo: {
      get: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
    },
  }
}

describe('createDispatchers', () => {
  it('session.save → sessionRepo.save', async () => {
    const repos = makeRepos()
    const d = createDispatchers(repos)
    const session = { id: 's1' } as any
    await d['session.save']!(session)
    expect(repos.sessionRepo.save).toHaveBeenCalledWith(session)
  })

  it('session.delete → sessionRepo.delete', async () => {
    const repos = makeRepos()
    await createDispatchers(repos)['session.delete']!('s1')
    expect(repos.sessionRepo.delete).toHaveBeenCalledWith('s1')
  })

  it('session.saveReadingDetails → sessionRepo.saveReadingDetails', async () => {
    const repos = makeRepos()
    const details = { sessionId: 's1' } as any
    await createDispatchers(repos)['session.saveReadingDetails']!(details)
    expect(repos.sessionRepo.saveReadingDetails).toHaveBeenCalledWith(details)
  })

  it('book.save / book.update / book.delete', async () => {
    const repos = makeRepos()
    const d = createDispatchers(repos)
    await d['book.save']!({ id: 'b1' } as any)
    await d['book.update']!({ id: 'b2' } as any)
    await d['book.delete']!('b3')
    expect(repos.bookRepo.save).toHaveBeenCalledWith({ id: 'b1' })
    expect(repos.bookRepo.update).toHaveBeenCalledWith({ id: 'b2' })
    expect(repos.bookRepo.delete).toHaveBeenCalledWith('b3')
  })

  it('book.updateCoverUrl → разбирает payload и вызывает с двумя аргументами', async () => {
    const repos = makeRepos()
    await createDispatchers(repos)['book.updateCoverUrl']!({
      bookId: 'b1',
      coverUrl: 'http://x',
    })
    expect(repos.bookRepo.updateCoverUrl).toHaveBeenCalledWith('b1', 'http://x')
  })

  it('activity.save / activity.delete', async () => {
    const repos = makeRepos()
    const d = createDispatchers(repos)
    await d['activity.save']!({ id: 'a1' } as any)
    await d['activity.delete']!('a2')
    expect(repos.activityRepo.save).toHaveBeenCalledWith({ id: 'a1' })
    expect(repos.activityRepo.delete).toHaveBeenCalledWith('a2')
  })

  it('activity.archive / activity.unarchive — извлекают id из payload', async () => {
    const repos = makeRepos()
    const d = createDispatchers(repos)
    await d['activity.archive']!({ id: 'a1' })
    await d['activity.unarchive']!({ id: 'a2' })
    expect(repos.activityRepo.archive).toHaveBeenCalledWith('a1')
    expect(repos.activityRepo.unarchive).toHaveBeenCalledWith('a2')
  })

  it('userSettings.save → userSettingsRepo.save', async () => {
    const repos = makeRepos()
    const settings = { userId: 'u1' } as any
    await createDispatchers(repos)['userSettings.save']!(settings)
    expect(repos.userSettingsRepo.save).toHaveBeenCalledWith(settings)
  })

  it('покрывает все 12 типов PendingWriteType', () => {
    const dispatchers = createDispatchers(makeRepos())
    const types = Object.keys(dispatchers).sort()
    expect(types).toEqual([
      'activity.archive',
      'activity.delete',
      'activity.save',
      'activity.unarchive',
      'book.delete',
      'book.save',
      'book.update',
      'book.updateCoverUrl',
      'session.delete',
      'session.save',
      'session.saveReadingDetails',
      'userSettings.save',
    ])
  })
})
