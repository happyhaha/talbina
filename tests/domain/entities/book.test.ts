import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createBook, finishBook } from '@/domain/entities/book'

describe('Book', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('createBook', () => {
    it('creates a book with reading status', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки', author: 'Джеймс Клир' })

      expect(book.title).toBe('Атомные привычки')
      expect(book.author).toBe('Джеймс Клир')
      expect(book.totalPages).toBeNull()
      expect(book.status).toBe('reading')
      expect(book.finishedAt).toBeNull()
    })

    it('creates a book without author', () => {
      const book = createBook({ userId: 'user-1', title: 'Коран' })

      expect(book.author).toBeNull()
    })

    it('rejects empty title', () => {
      expect(() => createBook({ userId: 'user-1', title: '' })).toThrow('Название книги не может быть пустым')
    })
  })

  describe('finishBook', () => {
    it('transitions book to finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки' })
      const finished = finishBook(book)

      expect(finished.status).toBe('finished')
      expect(finished.finishedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
    })

    it('throws if book is already finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Атомные привычки' })
      const finished = finishBook(book)

      expect(() => finishBook(finished)).toThrow('уже прочитана')
    })
  })
})
