import { describe, it, expect, vi } from 'vitest'
import {
  createBookUseCase,
  finishBookUseCase,
  createFinishedBookUseCase,
  updateBookUseCase,
  deleteBookUseCase,
  restoreBookUseCase,
  permanentlyDeleteBookUseCase,
  purgeExpiredTrashUseCase,
  recalculateBookCurrentPageUseCase,
  TRASH_RETENTION_MS,
} from '@/application/usecases/manage-book'
import { BookRepository } from '@/application/ports/book-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookData, ReadingDetailsData, SessionData } from '@/domain/types'

function makeBook(overrides: Partial<BookData> = {}): BookData {
  return {
    id: 'book-1',
    userId: 'user-1',
    title: 'Тест',
    author: null,
    totalPages: 250,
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
    deletedAt: null,
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }
}

function mockBookRepo(): BookRepository {
  return {
    getAll: vi.fn().mockResolvedValue([]),
    getByStatus: vi.fn().mockResolvedValue([]),
    getById: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    updateCoverUrl: vi.fn().mockResolvedValue(undefined),
  }
}

function mockSessionRepo(): SessionRepository {
  return {
    getActive: vi.fn().mockResolvedValue(null),
    getById: vi.fn().mockResolvedValue(null),
    getByDateRange: vi.fn().mockResolvedValue([]),
    getByActivity: vi.fn().mockResolvedValue([]),
    save: vi.fn().mockResolvedValue(undefined),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn().mockResolvedValue(null),
    getReadingDetailsByDateRange: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

describe('ManageBook', () => {
  it('creates a new book with currentPage matching initialPage', async () => {
    const repo = mockBookRepo()
    const result = await createBookUseCase(repo, {
      userId: 'user-1',
      title: 'Атомные привычки',
      author: 'Джеймс Клир',
      initialPage: 15,
    })
    expect(result.title).toBe('Атомные привычки')
    expect(result.status).toBe('reading')
    expect(result.currentPage).toBe(15)
    expect(result.deletedAt).toBeNull()
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('finishes a book', async () => {
    const book = makeBook({ totalPages: null })
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(book)
    const result = await finishBookUseCase(repo, 'book-1')
    expect(result.status).toBe('finished')
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('finishes a book with custom date options', async () => {
    const book = makeBook()
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(book)
    const finishedAt = new Date('2026-01-10T12:00:00Z')
    const result = await finishBookUseCase(repo, 'book-1', {
      finishedAt,
      readMonth: 1,
      readYear: 2026,
    })
    expect(result.status).toBe('finished')
    expect(result.finishedAt).toEqual(finishedAt)
    expect(result.readMonth).toBe(1)
    expect(result.readYear).toBe(2026)
    expect(repo.save).toHaveBeenCalledWith(result)
  })
})

describe('createFinishedBookUseCase', () => {
  it('creates a finished book and saves it', async () => {
    const repo = mockBookRepo()
    const book = await createFinishedBookUseCase(repo, {
      userId: 'user-1',
      title: 'Мастер и Маргарита',
      author: 'Булгаков',
      rating: 9,
      readMonth: 3,
      readYear: 2025,
    })
    expect(book.status).toBe('finished')
    expect(book.title).toBe('Мастер и Маргарита')
    expect(vi.mocked(repo.save)).toHaveBeenCalledOnce()
  })
})

describe('updateBookUseCase', () => {
  it('updates a book and saves it', async () => {
    const existing = makeBook({
      title: '1984',
      status: 'finished',
      readMonth: 1,
      readYear: 2020,
      finishedAt: new Date(),
    })
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(existing)
    const updated = await updateBookUseCase(repo, 'book-1', { author: 'Оруэлл', rating: 8 })
    expect(updated.author).toBe('Оруэлл')
    expect(updated.rating).toBe(8)
    expect(vi.mocked(repo.save)).toHaveBeenCalledOnce()
  })

  it('throws when book not found', async () => {
    const repo = mockBookRepo()
    await expect(updateBookUseCase(repo, 'nonexistent', { author: 'Тест' })).rejects.toThrow('Книга не найдена')
  })
})

describe('finishBookUseCase edge cases', () => {
  it('throws when book not found', async () => {
    const repo = mockBookRepo()
    await expect(finishBookUseCase(repo, 'nonexistent')).rejects.toThrow('Книга не найдена')
  })

  it('throws when book already finished', async () => {
    const finished = makeBook({ status: 'finished', finishedAt: new Date() })
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(finished)
    await expect(finishBookUseCase(repo, 'book-1')).rejects.toThrow('уже прочитана')
  })
})

describe('soft delete, restore, and trash cleanup', () => {
  it('soft-deletes book and cascades soft-delete to its sessions', async () => {
    const book = makeBook({ id: 'book-1' })
    const detail: ReadingDetailsData = {
      sessionId: 's1',
      bookId: 'book-1',
      startPage: 0,
      endPage: 40,
      comment: null,
      deletedAt: null,
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    }
    const session: SessionData = {
      id: 's1',
      userId: 'user-1',
      activityId: null,
      startedAt: new Date('2026-01-01T10:00:00Z'),
      stoppedAt: new Date('2026-01-01T10:30:00Z'),
      durationMs: 30 * 60000,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-01-01',
      deletedAt: null,
      updatedAt: new Date('2026-01-01T10:30:00Z'),
    }
    const bookRepo = mockBookRepo()
    const sessionRepo = mockSessionRepo()
    vi.mocked(bookRepo.getById).mockResolvedValue(book)
    vi.mocked(sessionRepo.getReadingDetailsByDateRange).mockResolvedValue([detail])
    vi.mocked(sessionRepo.getById).mockResolvedValue(session)

    await deleteBookUseCase(bookRepo, 'book-1', sessionRepo)

    expect(bookRepo.delete).not.toHaveBeenCalled()
    expect(bookRepo.save).toHaveBeenCalledOnce()
    const savedBook = vi.mocked(bookRepo.save).mock.calls[0][0]
    expect(savedBook.deletedAt).toBeInstanceOf(Date)
    expect(sessionRepo.saveReadingDetails).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's1', deletedAt: savedBook.deletedAt }),
    )
    expect(sessionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 's1', deletedAt: savedBook.deletedAt }),
    )
  })

  it('restores book and only sessions deleted together with the book', async () => {
    const deletedAt = new Date('2026-04-01T10:00:00Z')
    const earlierDeleted = new Date('2026-03-01T10:00:00Z')
    const book = makeBook({ id: 'book-1', deletedAt })
    const cascadedDetail: ReadingDetailsData = {
      sessionId: 's-cascade',
      bookId: 'book-1',
      startPage: 0,
      endPage: 50,
      comment: null,
      deletedAt,
      updatedAt: deletedAt,
    }
    const oldDetail: ReadingDetailsData = {
      sessionId: 's-old',
      bookId: 'book-1',
      startPage: 50,
      endPage: 99,
      comment: null,
      deletedAt: earlierDeleted,
      updatedAt: earlierDeleted,
    }
    const cascadedSession: SessionData = {
      id: 's-cascade',
      userId: 'user-1',
      activityId: null,
      startedAt: new Date('2026-03-20T12:00:00Z'),
      stoppedAt: new Date('2026-03-20T12:30:00Z'),
      durationMs: 30 * 60000,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-03-20',
      deletedAt,
      updatedAt: deletedAt,
    }
    const bookRepo = mockBookRepo()
    const sessionRepo = mockSessionRepo()
    vi.mocked(bookRepo.getById)
      .mockResolvedValueOnce(book)
      .mockResolvedValueOnce({ ...book, deletedAt: null })
    vi.mocked(sessionRepo.getReadingDetailsByDateRange)
      .mockResolvedValueOnce([cascadedDetail, oldDetail])
      .mockResolvedValueOnce([{ ...cascadedDetail, deletedAt: null }])
    vi.mocked(sessionRepo.getById).mockResolvedValue(cascadedSession)

    const restored = await restoreBookUseCase(bookRepo, 'book-1', sessionRepo)

    expect(restored.deletedAt).toBeNull()
    expect(restored.currentPage).toBe(50)
    expect(sessionRepo.saveReadingDetails).toHaveBeenCalledTimes(1)
    expect(sessionRepo.saveReadingDetails).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's-cascade', deletedAt: null }),
    )
    expect(sessionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 's-cascade', deletedAt: null }),
    )
  })

  it('permanently deletes a book via bookRepo.delete', async () => {
    const repo = mockBookRepo()
    await permanentlyDeleteBookUseCase(repo, 'book-1')
    expect(repo.delete).toHaveBeenCalledWith('book-1')
  })

  it('purges only books older than 30 days in trash', async () => {
    const now = new Date('2026-05-01T12:00:00Z')
    const expired = makeBook({
      id: 'b-expired',
      deletedAt: new Date(now.getTime() - TRASH_RETENTION_MS - 1000),
    })
    const recent = makeBook({
      id: 'b-recent',
      deletedAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
    })
    const active = makeBook({ id: 'b-active', deletedAt: null })
    const repo = mockBookRepo()
    vi.mocked(repo.getAll).mockResolvedValue([expired, recent, active])

    const count = await purgeExpiredTrashUseCase(repo, 'user-1', now)
    expect(count).toBe(1)
    expect(repo.delete).toHaveBeenCalledTimes(1)
    expect(repo.delete).toHaveBeenCalledWith('b-expired')
  })

  it('recalculates book currentPage from active reading details', async () => {
    const book = makeBook({ id: 'book-1', initialPage: 10, currentPage: 10 })
    const bookRepo = mockBookRepo()
    const sessionRepo = mockSessionRepo()
    vi.mocked(bookRepo.getById).mockResolvedValue(book)
    vi.mocked(sessionRepo.getReadingDetailsByDateRange).mockResolvedValue([
      {
        sessionId: 's1',
        bookId: 'book-1',
        startPage: 10,
        endPage: 75,
        comment: null,
        deletedAt: null,
        updatedAt: new Date(),
      },
    ])

    const updated = await recalculateBookCurrentPageUseCase(bookRepo, sessionRepo, 'book-1')
    expect(updated?.currentPage).toBe(75)
    expect(bookRepo.save).toHaveBeenCalledWith(expect.objectContaining({ currentPage: 75 }))
  })
})
