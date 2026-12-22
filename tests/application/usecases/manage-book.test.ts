import { describe, it, expect, vi } from 'vitest'
import { createBookUseCase, finishBookUseCase, createFinishedBookUseCase, updateBookUseCase, deleteBookUseCase } from '@/application/usecases/manage-book'
import { BookRepository } from '@/application/ports/book-repository'
import { BookData } from '@/domain/types'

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

describe('ManageBook', () => {
  it('creates a new book', async () => {
    const repo = mockBookRepo()
    const result = await createBookUseCase(repo, { userId: 'user-1', title: 'Атомные привычки', author: 'Джеймс Клир' })
    expect(result.title).toBe('Атомные привычки')
    expect(result.status).toBe('reading')
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('finishes a book', async () => {
    const book: BookData = {
      id: 'book-1', userId: 'user-1', title: 'Тест', author: null,
      totalPages: null, initialPage: 0, coverUrl: null, status: 'reading',
      createdAt: new Date(), finishedAt: null,
      rating: null, readMonth: null, readYear: null, note: null,
      updatedAt: new Date(),
    }
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(book)
    const result = await finishBookUseCase(repo, 'book-1')
    expect(result.status).toBe('finished')
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('finishes a book with custom date options', async () => {
    const book: BookData = {
      id: 'book-1', userId: 'user-1', title: 'Тест', author: null,
      totalPages: 250, initialPage: 0, coverUrl: null, status: 'reading',
      createdAt: new Date(), finishedAt: null,
      rating: null, readMonth: null, readYear: null, note: null,
      updatedAt: new Date(),
    }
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
    const existing: BookData = {
      id: 'book-1', userId: 'user-1', title: '1984', author: null,
      totalPages: null, initialPage: 0, coverUrl: null, status: 'finished',
      rating: null, readMonth: 1, readYear: 2020, note: null,
      createdAt: new Date(), finishedAt: new Date(),
      updatedAt: new Date(),
    }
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
    const finished: BookData = {
      id: 'book-1', userId: 'user-1', title: 'Тест', author: null,
      totalPages: null, initialPage: 0, coverUrl: null, status: 'finished',
      rating: null, readMonth: null, readYear: null, note: null,
      createdAt: new Date(), finishedAt: new Date(),
      updatedAt: new Date(),
    }
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(finished)
    await expect(finishBookUseCase(repo, 'book-1')).rejects.toThrow('уже прочитана')
  })
})

describe('deleteBookUseCase', () => {
  it('deletes a book', async () => {
    const repo = mockBookRepo()
    await deleteBookUseCase(repo, 'book-1')
    expect(vi.mocked(repo.delete)).toHaveBeenCalledWith('book-1')
  })
})
