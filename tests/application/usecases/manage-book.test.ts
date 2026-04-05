import { describe, it, expect, vi } from 'vitest'
import { createBookUseCase, finishBookUseCase } from '@/application/usecases/manage-book'
import { BookRepository } from '@/application/ports/book-repository'
import { BookData } from '@/domain/types'

function mockBookRepo(): BookRepository {
  return { getAll: vi.fn().mockResolvedValue([]), getByStatus: vi.fn().mockResolvedValue([]), getById: vi.fn(), save: vi.fn().mockResolvedValue(undefined) }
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
    const book: BookData = { id: 'book-1', userId: 'user-1', title: 'Тест', author: null, totalPages: null, status: 'reading', createdAt: new Date(), finishedAt: null }
    const repo = mockBookRepo()
    vi.mocked(repo.getById).mockResolvedValue(book)
    const result = await finishBookUseCase(repo, 'book-1')
    expect(result.status).toBe('finished')
    expect(repo.save).toHaveBeenCalledOnce()
  })
})
