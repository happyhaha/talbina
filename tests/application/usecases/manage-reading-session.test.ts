import { describe, it, expect, vi } from 'vitest'
import { addReadingSession, editReadingSession, deleteReadingSession } from '@/application/usecases/manage-reading-session'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { BookData, ReadingDetailsData, SessionData } from '@/domain/types'

function mockSessionRepo(): SessionRepository {
  return {
    getActive: vi.fn(),
    getById: vi.fn(),
    getByDateRange: vi.fn().mockResolvedValue([]),
    getByActivity: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn().mockResolvedValue(null),
    getReadingDetailsByDateRange: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

function mockBookRepo(book: BookData | null = makeBook()): BookRepository {
  return {
    getAll: vi.fn().mockResolvedValue(book ? [book] : []),
    getByStatus: vi.fn().mockResolvedValue(book ? [book] : []),
    getById: vi.fn().mockResolvedValue(book),
    save: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    updateCoverUrl: vi.fn().mockResolvedValue(undefined),
  }
}

function makeBook(overrides: Partial<BookData> = {}): BookData {
  return {
    id: 'book-1',
    userId: 'user-1',
    title: 'Book',
    author: null,
    totalPages: 300,
    initialPage: 10,
    currentPage: 10,
    coverUrl: null,
    status: 'reading',
    createdAt: new Date('2026-09-01T00:00:00Z'),
    finishedAt: null,
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    deletedAt: null,
    updatedAt: new Date('2026-09-01T00:00:00Z'),
    ...overrides,
  }
}

function stoppedSession(): SessionData {
  return {
    id: 'session-1',
    userId: 'user-1',
    activityId: null,
    startedAt: new Date('2026-09-07T06:00:00Z'),
    stoppedAt: new Date('2026-09-07T08:00:00Z'),
    durationMs: 2 * 3600000,
    pausedAt: null,
    totalPausedMs: 0,
    date: '2026-09-07',
    deletedAt: null,
    updatedAt: new Date('2026-09-07T08:00:00Z'),
  }
}

function makeDetails(overrides: Partial<ReadingDetailsData> = {}): ReadingDetailsData {
  return {
    sessionId: 'session-1',
    bookId: 'book-1',
    startPage: 145,
    endPage: 173,
    comment: null,
    deletedAt: null,
    updatedAt: new Date('2026-09-07T08:00:00Z'),
    ...overrides,
  }
}

describe('addReadingSession', () => {
  it('creates session without activityId and recalculates book currentPage', async () => {
    const repo = mockSessionRepo()
    const bookRepo = mockBookRepo(makeBook({ currentPage: 10 }))
    vi.mocked(repo.getReadingDetailsByDateRange).mockResolvedValue([
      makeDetails({ endPage: 173 }),
    ])

    const session = await addReadingSession(repo, {
      userId: 'user-1', bookId: 'book-1',
      date: '2026-09-06', durationMs: 40 * 60000,
      startPage: 145, endPage: 173, comment: null,
    }, bookRepo)

    expect(session.activityId).toBeNull()
    expect(session.deletedAt).toBeNull()
    expect(session.date).toBe('2026-09-06')
    expect(session.durationMs).toBe(40 * 60000)
    expect(repo.save).toHaveBeenCalledOnce()
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
    const details = vi.mocked(repo.saveReadingDetails).mock.calls[0][0]
    expect(details.sessionId).toBe(session.id)
    expect(details.bookId).toBe('book-1')
    expect(details.startPage).toBe(145)
    expect(details.endPage).toBe(173)
    expect(bookRepo.save).toHaveBeenCalledOnce()
    expect(vi.mocked(bookRepo.save).mock.calls[0][0].currentPage).toBe(173)
  })

  it('rejects endPage below startPage', async () => {
    const repo = mockSessionRepo()
    await expect(addReadingSession(repo, {
      userId: 'u', bookId: 'b',
      date: '2026-09-06', durationMs: 60000, startPage: 200, endPage: 100, comment: null,
    })).rejects.toThrow('Конечная страница не может быть меньше начальной')
  })
})

describe('editReadingSession', () => {
  it('updates duration, re-saves details, keeps startedAt, and recalculates currentPage', async () => {
    const repo = mockSessionRepo()
    const bookRepo = mockBookRepo(makeBook({ currentPage: 100 }))
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    vi.mocked(repo.getReadingDetailsByDateRange).mockResolvedValue([
      makeDetails({ endPage: 173 }),
    ])

    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1',
      durationMs: 40 * 60000, startPage: 145, endPage: 173, comment: 'ок',
    }, bookRepo)

    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.durationMs).toBe(40 * 60000)
    expect(saved.startedAt).toEqual(new Date('2026-09-07T06:00:00Z'))
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
    expect(bookRepo.save).toHaveBeenCalledOnce()
    expect(vi.mocked(bookRepo.save).mock.calls[0][0].currentPage).toBe(173)
  })

  it('moves session when date given', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1', date: '2026-08-20',
      durationMs: 25 * 60000, startPage: 10, endPage: 30, comment: null,
    })
    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.date).toBe('2026-08-20')
    expect(saved.startedAt).toEqual(new Date('2026-08-20T12:00:00.000Z'))
  })

  it('throws when session missing', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(null)
    await expect(editReadingSession(repo, {
      sessionId: 'nope', bookId: 'b', durationMs: 60000, startPage: 1, endPage: 2, comment: null,
    })).rejects.toThrow('Сессия не найдена')
  })
})

describe('deleteReadingSession', () => {
  it('soft deletes session and reading details and recalculates currentPage', async () => {
    const repo = mockSessionRepo()
    const bookRepo = mockBookRepo(makeBook({ initialPage: 10, currentPage: 173 }))
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    vi.mocked(repo.getReadingDetails).mockResolvedValue(makeDetails())
    vi.mocked(repo.getReadingDetailsByDateRange).mockResolvedValue([
      makeDetails({ sessionId: 'session-0', endPage: 80 }),
    ])

    await deleteReadingSession(repo, 'session-1', bookRepo)

    expect(repo.delete).not.toHaveBeenCalled()
    expect(repo.save).toHaveBeenCalledOnce()
    expect(vi.mocked(repo.save).mock.calls[0][0].deletedAt).toBeInstanceOf(Date)
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
    expect(vi.mocked(repo.saveReadingDetails).mock.calls[0][0].deletedAt).toBeInstanceOf(Date)
    expect(bookRepo.save).toHaveBeenCalledOnce()
    expect(vi.mocked(bookRepo.save).mock.calls[0][0].currentPage).toBe(80)
  })

  it('falls back to repo.delete when session is missing', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(null)
    await deleteReadingSession(repo, 'session-1')
    expect(repo.delete).toHaveBeenCalledWith('session-1')
  })
})
