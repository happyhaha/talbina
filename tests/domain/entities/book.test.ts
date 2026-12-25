import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createBook, finishBook, createFinishedBook, updateBook } from '@/domain/entities/book'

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

  describe('createFinishedBook', () => {
    it('creates a book with status finished', () => {
      const book = createFinishedBook({
        userId: 'user-1',
        title: 'Мастер и Маргарита',
        author: 'Булгаков',
        rating: 9,
        readMonth: 3,
        readYear: 2025,
        note: 'Потрясающая книга',
      })
      expect(book.status).toBe('finished')
      expect(book.title).toBe('Мастер и Маргарита')
      expect(book.author).toBe('Булгаков')
      expect(book.rating).toBe(9)
      expect(book.readMonth).toBe(3)
      expect(book.readYear).toBe(2025)
      expect(book.note).toBe('Потрясающая книга')
      expect(book.finishedAt).toBeInstanceOf(Date)
    })

    it('requires title', () => {
      expect(() => createFinishedBook({
        userId: 'user-1', title: '', readMonth: 3, readYear: 2025,
      })).toThrow('Название книги не может быть пустым')
    })

    it('allows minimal fields', () => {
      const book = createFinishedBook({
        userId: 'user-1', title: '1984', readMonth: 1, readYear: 2020,
      })
      expect(book.author).toBeNull()
      expect(book.rating).toBeNull()
      expect(book.note).toBeNull()
      expect(book.status).toBe('finished')
    })
  })

  describe('updateBook', () => {
    it('updates editable fields', () => {
      const book = createFinishedBook({
        userId: 'user-1', title: '1984', readMonth: 1, readYear: 2020,
      })
      const updated = updateBook(book, {
        author: 'Оруэлл', rating: 8, note: 'Классика',
        coverUrl: 'https://example.com/cover.jpg',
      })
      expect(updated.author).toBe('Оруэлл')
      expect(updated.rating).toBe(8)
      expect(updated.note).toBe('Классика')
      expect(updated.coverUrl).toBe('https://example.com/cover.jpg')
      expect(updated.title).toBe('1984')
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

  describe('finishBook sets read month/year', () => {
    it('fills readMonth/readYear with current when missing', () => {
      // системное время в beforeEach: 2026-04-05
      const book = createBook({ userId: 'user-1', title: 'Обломов', totalPages: 500 })
      const finished = finishBook(book)
      expect(finished.status).toBe('finished')
      expect(finished.readMonth).toBe(4)
      expect(finished.readYear).toBe(2026)
    })

    it('keeps existing readMonth/readYear if already set', () => {
      const book = { ...createBook({ userId: 'user-1', title: 'Обломов', totalPages: 500 }), readMonth: 1, readYear: 2025 }
      const finished = finishBook(book)
      expect(finished.readMonth).toBe(1)
      expect(finished.readYear).toBe(2025)
    })

    it('uses custom finishedAt/readMonth/readYear while keeping updatedAt as now', () => {
      const book = createBook({ userId: 'user-1', title: 'Дюна', totalPages: 600 })
      const backdated = new Date('2026-02-15T12:00:00Z')
      const finished = finishBook(book, {
        finishedAt: backdated,
        readMonth: 2,
        readYear: 2026,
      })
      expect(finished.status).toBe('finished')
      expect(finished.finishedAt).toEqual(backdated)
      expect(finished.readMonth).toBe(2)
      expect(finished.readYear).toBe(2026)
      expect(finished.updatedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
    })

    it('derives readMonth/readYear from custom finishedAt when omitted', () => {
      const book = createBook({ userId: 'user-1', title: 'Дюна', totalPages: 600 })
      const backdated = new Date('2025-11-20T12:00:00Z')
      const finished = finishBook(book, { finishedAt: backdated })
      expect(finished.finishedAt).toEqual(backdated)
      expect(finished.readMonth).toBe(11)
      expect(finished.readYear).toBe(2025)
      expect(finished.updatedAt).toEqual(new Date('2026-04-05T10:00:00Z'))
    })
  })

  describe('createBook already-finished path', () => {
    it('sets readMonth/readYear when created already finished', () => {
      const book = createBook({ userId: 'user-1', title: 'Тонкая книга', totalPages: 100, initialPage: 100 })
      expect(book.status).toBe('finished')
      expect(book.readMonth).toBe(4)
      expect(book.readYear).toBe(2026)
      expect(book.currentPage).toBe(100)
    })
  })

  describe('currentPage and soft delete helpers', () => {
    it('initializes currentPage from initialPage and updates safely', async () => {
      const { setBookCurrentPage, softDeleteBook, restoreBook } = await import('@/domain/entities/book')
      const book = createBook({ userId: 'user-1', title: 'Дюна', totalPages: 600, initialPage: 45 })
      expect(book.currentPage).toBe(45)
      expect(book.deletedAt).toBeNull()

      const moved = setBookCurrentPage(book, 120)
      expect(moved.currentPage).toBe(120)

      const clamped = setBookCurrentPage(book, -10)
      expect(clamped.currentPage).toBe(0)

      const trashed = softDeleteBook(moved, new Date('2026-04-10T12:00:00Z'))
      expect(trashed.deletedAt).toEqual(new Date('2026-04-10T12:00:00Z'))

      const restored = restoreBook(trashed, new Date('2026-04-11T12:00:00Z'))
      expect(restored.deletedAt).toBeNull()
      expect(restored.currentPage).toBe(120)
    })
  })
})
