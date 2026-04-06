import { BookData, BookId, UserId } from '@/domain/types'

export interface BookRepository {
  getAll(userId: UserId): Promise<BookData[]>
  getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]>
  getById(id: BookId): Promise<BookData | null>
  save(book: BookData): Promise<void>
  update(book: BookData): Promise<void>
  delete(bookId: BookId): Promise<void>
  updateCoverUrl(bookId: BookId, coverUrl: string): Promise<void>
}
